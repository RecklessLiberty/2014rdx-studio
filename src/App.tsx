/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Gauge, MapPin, Music, Smartphone, Sun, WifiOff, Wrench } from 'lucide-react';
import { CockpitView } from './components/CockpitView';
import { MapsView } from './components/MapsView';
import { AudioView } from './components/AudioView';
import { CarModsView } from './components/CarModsView';
import { ProjectExplorerView } from './components/ProjectExplorerView';
import { BuildGuideView } from './components/BuildGuideView';
import { PWAInstallModal } from './components/PWAInstallModal';
import {
  useOnlineStatus,
  usePWAInstall,
  useScreenWakeLock,
} from './hooks/usePWAInstall';
import {
  AndroidProjectConfig,
  DEFAULT_ANDROID_CONFIG,
  generateAndroidProjectFiles,
} from './utils/androidProject';
import {
  CarModConfig,
  loadCarModConfig,
  saveCarModConfig,
} from './utils/carMods';
import {
  EMPTY_TELEMETRY,
  LiveRdxTelemetry,
  metersPerSecToMph,
  parseElm327Response,
} from './utils/telemetry';
import { buildZipArchive } from './utils/zipBuilder';

type WorkspaceTab = 'cockpit' | 'maps' | 'audio' | 'mods' | 'android';
type AndroidSubTab = 'files' | 'guide';

declare global {
  interface Window {
    AndroidRDX?: {
      triggerPairDialog: () => void;
      sendMediaKey?: (action: string) => void;
      openMapsNavigation?: () => void;
    };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('cockpit');
  const [androidSubTab, setAndroidSubTab] = useState<AndroidSubTab>('files');
  const [androidConfig, setAndroidConfig] = useState<AndroidProjectConfig>(DEFAULT_ANDROID_CONFIG);
  const [carMods, setCarMods] = useState<CarModConfig>(() => loadCarModConfig());
  const [telemetry, setTelemetry] = useState<LiveRdxTelemetry>(EMPTY_TELEMETRY);
  const [btError, setBtError] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [mapsQuotaReached, setMapsQuotaReached] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const { wakeLockActive, wakeLockSupported, toggleWakeLock } = useScreenWakeLock();

  const gpsWatchRef = useRef<number | null>(null);

  useEffect(() => {
    saveCarModConfig(carMods);
  }, [carMods]);

  // Listen for Google Maps Platform Demo Key quota exceeded events
  useEffect(() => {
    const onQuota = () => setMapsQuotaReached(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Listen for native Android WebView bridge Bluetooth & OBD-II telemetry events
  useEffect(() => {
    const onBtState = (event: Event) => {
      const custom = event as CustomEvent<{ connected?: boolean; device?: string }>;
      const connected = Boolean(custom.detail?.connected);
      setTelemetry((prev) => ({
        ...prev,
        btConnected: connected,
        btDeviceName: connected ? custom.detail?.device || 'HandsFreeLink' : null,
        lastUpdatedIso: new Date().toISOString(),
      }));
    };

    const onObdTelemetry = (event: Event) => {
      const custom = event as CustomEvent<Partial<LiveRdxTelemetry> & { rawElm327?: string }>;
      const detail = custom.detail || {};
      const parsed = detail.rawElm327 ? parseElm327Response(detail.rawElm327) : {};

      setTelemetry((prev) => ({
        ...prev,
        obdConnected: true,
        rpm: detail.rpm ?? parsed.rpm ?? prev.rpm,
        speedMph: detail.speedMph ?? parsed.speedMph ?? prev.speedMph,
        speedSource:
          detail.speedMph !== undefined || parsed.speedMph !== undefined ? 'obd' : prev.speedSource,
        coolantTempF: detail.coolantTempF ?? parsed.coolantTempF ?? prev.coolantTempF,
        intakeTempF: detail.intakeTempF ?? parsed.intakeTempF ?? prev.intakeTempF,
        throttlePct: detail.throttlePct ?? parsed.throttlePct ?? prev.throttlePct,
        engineLoadPct: detail.engineLoadPct ?? parsed.engineLoadPct ?? prev.engineLoadPct,
        batteryVolts: detail.batteryVolts ?? parsed.batteryVolts ?? prev.batteryVolts,
        dtcCodes: detail.dtcCodes ?? parsed.dtcCodes ?? prev.dtcCodes,
        lastUpdatedIso: new Date().toISOString(),
      }));
    };

    window.addEventListener('rdx-bluetooth-state', onBtState);
    window.addEventListener('rdx-obd-telemetry', onObdTelemetry);
    return () => {
      window.removeEventListener('rdx-bluetooth-state', onBtState);
      window.removeEventListener('rdx-obd-telemetry', onObdTelemetry);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (gpsWatchRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
      }
    };
  }, []);

  const handleToggleGps = useCallback(() => {
    if (gpsWatchRef.current !== null) {
      navigator.geolocation.clearWatch(gpsWatchRef.current);
      gpsWatchRef.current = null;
      setGpsError(null);
      setTelemetry((prev) => ({
        ...prev,
        gpsActive: false,
        gpsLat: null,
        gpsLng: null,
        gpsHeadingDeg: null,
        gpsAccuracyMeters: null,
        speedMph: prev.speedSource === 'gps' ? null : prev.speedMph,
        speedSource: prev.speedSource === 'gps' ? null : prev.speedSource,
      }));
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }

    setGpsError(null);
    setTelemetry((prev) => ({ ...prev, gpsActive: true }));

    gpsWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const gpsMph = metersPerSecToMph(pos.coords.speed);
        setGpsError(null);
        setTelemetry((prev) => ({
          ...prev,
          gpsActive: true,
          gpsLat: pos.coords.latitude,
          gpsLng: pos.coords.longitude,
          gpsHeadingDeg: pos.coords.heading,
          gpsAccuracyMeters: pos.coords.accuracy,
          speedMph: prev.speedSource === 'obd' ? prev.speedMph : gpsMph,
          speedSource: prev.speedSource === 'obd' ? 'obd' : gpsMph !== null ? 'gps' : prev.speedSource,
          lastUpdatedIso: new Date().toISOString(),
        }));
      },
      (err) => {
        if (gpsWatchRef.current !== null) {
          navigator.geolocation.clearWatch(gpsWatchRef.current);
          gpsWatchRef.current = null;
        }
        setTelemetry((prev) => ({ ...prev, gpsActive: false }));
        setGpsError(err.message || 'Location permission denied or unavailable.');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
  }, []);

  const handleConnectBleObd = useCallback(async () => {
    setBtError(null);
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: {
          filters?: Array<{ namePrefix?: string; services?: string[] }>;
          acceptAllDevices?: boolean;
          optionalServices?: string[];
        }) => Promise<{ name?: string; gatt?: { connect: () => Promise<unknown> } }>;
      };
    };

    if (!nav.bluetooth) {
      setBtError(
        'Web Bluetooth requires Chrome/Edge on Android or desktop over HTTPS, or the installed Android APK.'
      );
      return;
    }

    try {
      const device = await nav.bluetooth.requestDevice({
        filters: [
          { namePrefix: 'OBD' },
          { namePrefix: 'ELM' },
          { namePrefix: 'VEEPEAK' },
          { namePrefix: 'VLINK' },
        ],
        optionalServices: ['0000fff0-0000-1000-8000-00805f9b34fb', '0000ffe0-0000-1000-8000-00805f9b34fb'],
      });
      await device.gatt?.connect();
      setTelemetry((prev) => ({
        ...prev,
        obdConnected: true,
        obdDeviceName: device.name || 'BLE OBD-II Adapter',
        lastUpdatedIso: new Date().toISOString(),
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bluetooth connection canceled.';
      setBtError(msg);
    }
  }, []);

  const handlePairHandsFreeLink = useCallback(() => {
    setBtError(null);
    if (window.AndroidRDX && typeof window.AndroidRDX.triggerPairDialog === 'function') {
      window.AndroidRDX.triggerPairDialog();
    } else {
      setBtError(
        'Android CompanionDeviceManager lock-screen pairing runs inside the installed Android APK. Open Install App or the Android APK tab to get it.'
      );
    }
  }, []);

  const handleDownloadAndroidProjectZip = () => {
    const files = generateAndroidProjectFiles(androidConfig);
    const zipBytes = buildZipArchive(
      files.map((f) => ({
        path: `RdxCompanion/${f.path}`,
        content: f.content,
      }))
    );

    const blob = new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '2014-rdx-companion-android.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setDownloadNotice(
      `Downloaded 2014-rdx-companion-android.zip (${files.length} source files + GitHub Actions cloud APK builder)`
    );
    window.setTimeout(() => setDownloadNotice(null), 4500);
  };

  const handlePrimaryInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) setInstallModalOpen(true);
    } else {
      setInstallModalOpen(true);
    }
  };

  const gpsCoords =
    telemetry.gpsLat !== null && telemetry.gpsLng !== null
      ? { lat: telemetry.gpsLat, lng: telemetry.gpsLng }
      : null;

  const navItems: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'cockpit', label: 'Cockpit', icon: Gauge },
    { id: 'maps', label: 'Maps', icon: MapPin },
    { id: 'audio', label: 'Audio', icon: Music },
    { id: 'mods', label: 'Car Mods', icon: Wrench },
    { id: 'android', label: 'Android Source', icon: Smartphone },
  ];

  return (
    <div className="min-h-screen bg-[#0A0D12] text-slate-100 flex flex-col">
      {mapsQuotaReached && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#0A0D12]/95 backdrop-blur border-b border-[#1C2330]">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          <a
            href="#cockpit"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('cockpit');
            }}
            className="font-display text-base md:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            2014 RDX Companion
          </a>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeTab === item.id
                    ? 'text-white border-[#C8102E]'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {!isInstalled ? (
            <button
              type="button"
              onClick={() => void handlePrimaryInstallClick()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Install App
            </button>
          ) : wakeLockSupported ? (
            <button
              type="button"
              onClick={() => void toggleWakeLock()}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                wakeLockActive
                  ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#161E2B] text-slate-200 border-[#283448]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              {wakeLockActive ? 'Screen Awake' : 'Keep Awake'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDownloadAndroidProjectZip}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Download Source (.zip)
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 md:px-6 py-5 md:py-7 pb-20 md:pb-7">
        {downloadNotice && (
          <div
            role="status"
            className="mb-5 px-4 py-3 rounded-lg bg-[#121A26] border border-emerald-500/40 text-sm text-emerald-300 flex items-center justify-between"
          >
            <span>{downloadNotice}</span>
            <button
              type="button"
              onClick={() => setDownloadNotice(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'cockpit' && (
          <CockpitView
            telemetry={telemetry}
            carMods={carMods}
            btError={btError}
            gpsError={gpsError}
            onConnectObd={() => void handleConnectBleObd()}
            onPairHandsFreeLink={handlePairHandsFreeLink}
            onToggleGps={handleToggleGps}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'maps' && (
          <MapsView
            gpsPosition={gpsCoords}
            gpsActive={telemetry.gpsActive}
            gpsHeadingDeg={telemetry.gpsHeadingDeg}
            gpsError={gpsError}
            units={carMods.units}
            onToggleGps={handleToggleGps}
          />
        )}

        {activeTab === 'audio' && (
          <AudioView
            btConnected={telemetry.btConnected}
            btDeviceName={telemetry.btDeviceName}
          />
        )}

        {activeTab === 'mods' && (
          <CarModsView config={carMods} onChange={setCarMods} />
        )}

        {activeTab === 'android' && (
          <div className="space-y-6">
            <div className="inline-flex items-center gap-1 p-1 bg-[#0F141C] border border-[#1E2736] rounded-lg">
              <button
                type="button"
                onClick={() => setAndroidSubTab('files')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  androidSubTab === 'files'
                    ? 'bg-[#1D2738] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Project Files
              </button>
              <button
                type="button"
                onClick={() => setAndroidSubTab('guide')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  androidSubTab === 'guide'
                    ? 'bg-[#1D2738] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Ubuntu Build Guide
              </button>
            </div>

            {androidSubTab === 'files' ? (
              <ProjectExplorerView
                config={androidConfig}
                onConfigChange={setAndroidConfig}
                onDownloadZip={handleDownloadAndroidProjectZip}
              />
            ) : (
              <BuildGuideView onDownloadZip={handleDownloadAndroidProjectZip} />
            )}
          </div>
        )}
      </main>

      {/* Mobile Phone Thumb Navigation Bar (<= 15% aggregate sticky height with h-14 header) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0C1017]/95 backdrop-blur border-t border-[#1C2330] h-14 grid grid-cols-5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#E11D48]' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-[68px]">
                {item.label === 'Android Source' ? 'Source' : item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Non-intrusive Offline Indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Offline Mode — Local telemetry, audio, and car mods remain available.</span>
        </div>
      )}

      <PWAInstallModal
        open={installModalOpen}
        isInstallable={isInstallable}
        isIOS={isIOS}
        wakeLockActive={wakeLockActive}
        wakeLockSupported={wakeLockSupported}
        onClose={() => setInstallModalOpen(false)}
        onInstallPwa={install}
        onDownloadAndroidZip={handleDownloadAndroidProjectZip}
        onToggleWakeLock={() => void toggleWakeLock()}
      />
    </div>
  );
}
