import React from 'react';
import {
  Bluetooth,
  BluetoothConnected,
  LocateFixed,
  MapPin,
  Music,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { SpeedometerDial, TachometerDial } from './GaugeCluster';
import { CarModConfig, computeTireSpeedFactor } from '../utils/carMods';
import {
  estimateGearFromLiveSensors,
  fahrenheitToCelsius,
  headingToCardinal,
  LiveRdxTelemetry,
  mphToKmh,
} from '../utils/telemetry';

interface CockpitViewProps {
  telemetry: LiveRdxTelemetry;
  carMods: CarModConfig;
  btError: string | null;
  gpsError: string | null;
  onConnectObd: () => void;
  onPairHandsFreeLink: () => void;
  onToggleGps: () => void;
  onNavigateTab: (tab: 'maps' | 'audio' | 'mods' | 'android') => void;
}

export const CockpitView: React.FC<CockpitViewProps> = ({
  telemetry,
  carMods,
  btError,
  gpsError,
  onConnectObd,
  onPairHandsFreeLink,
  onToggleGps,
  onNavigateTab,
}) => {
  const speedFactor = computeTireSpeedFactor(carMods.tireSpec);
  const rawSpeedMph =
    telemetry.speedMph === null
      ? null
      : telemetry.speedSource === 'obd'
        ? Math.round(telemetry.speedMph * speedFactor)
        : telemetry.speedMph;

  const displaySpeed =
    rawSpeedMph === null
      ? null
      : carMods.units === 'metric'
        ? mphToKmh(rawSpeedMph)
        : rawSpeedMph;

  const speedUnit: 'MPH' | 'KM/H' = carMods.units === 'metric' ? 'KM/H' : 'MPH';
  const speedSourceLabel =
    telemetry.speedSource === 'obd'
      ? `OBD-II · Tire Scale ${(speedFactor * 100).toFixed(1)}%`
      : telemetry.speedSource === 'gps'
        ? `Live GPS · Heading ${headingToCardinal(telemetry.gpsHeadingDeg)}`
        : 'Awaiting OBD-II or GPS';

  const gear = estimateGearFromLiveSensors(rawSpeedMph, telemetry.rpm);

  const displayTemp = (tempF: number | null) => {
    if (tempF === null) return '—';
    return carMods.units === 'metric' ? `${fahrenheitToCelsius(tempF)} °C` : `${tempF} °F`;
  };

  const coolantHigh =
    telemetry.coolantTempF !== null && telemetry.coolantTempF >= carMods.coolantWarnF;
  const voltageLow =
    telemetry.batteryVolts !== null && telemetry.batteryVolts <= carMods.lowVoltageWarn;

  const vcmLabel =
    carMods.vcmHardware === 'stock'
      ? telemetry.obdConnected
        ? 'OEM VCM Active'
        : '—'
      : carMods.vcmHardware === 'svcm_muzzler'
        ? 'S-VCM Locked 6-CYL'
        : 'VCM Tuner II · 6-CYL';

  return (
    <div className="space-y-6">
      {/* Live 2014 Acura RDX Landscape Instrument Cluster */}
      <section
        aria-label="2014 Acura RDX Live Instrument Cluster"
        data-testid="rdx-cockpit"
        className="bg-[#0F141C] border border-[#1E2736] rounded-xl overflow-hidden"
      >
        {/* Top Vehicle Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 border-b border-[#1E2736] bg-[#0C1017]">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-display font-semibold text-slate-100 tracking-wide">
              2014 Acura RDX · J35Z2 3.5L V6
            </span>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">/</span>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {carMods.ecuCalibration.toUpperCase()} · {carMods.tireSpec.widthMm}/{carMods.tireSpec.aspectRatio}R{carMods.tireSpec.rimInches}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-medium">
            {telemetry.btConnected || telemetry.obdConnected ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <BluetoothConnected className="w-4 h-4" aria-hidden="true" />
                <span>{telemetry.obdDeviceName || telemetry.btDeviceName || 'Connected'}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <Bluetooth className="w-4 h-4" aria-hidden="true" />
                <span>Hardware Standby</span>
              </span>
            )}
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={telemetry.gpsActive ? 'text-emerald-400' : 'text-slate-500'}>
              {telemetry.gpsActive ? 'GPS Active' : 'GPS Off'}
            </span>
          </div>
        </div>

        {/* 3-Column Gauge Cluster */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 items-center">
          <div className="lg:col-span-4 flex justify-center">
            <TachometerDial
              rpm={telemetry.rpm}
              redlineRpm={carMods.redlineRpm}
              vtecEngageRpm={carMods.vtecEngageRpm}
              shiftLightRpm={carMods.shiftLightRpm}
              shiftLightEnabled={carMods.shiftLightEnabled}
            />
          </div>

          {/* Center Multi-Information Display */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Gear</div>
                  <div className="text-xs text-slate-500 mt-0.5">6-Speed AT</div>
                </div>
                <div
                  data-testid="gear-readout"
                  className="font-mono text-3xl font-bold text-[#E11D48] tabular-nums"
                >
                  {gear}
                </div>
              </div>

              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg px-4 py-3 flex flex-col justify-between">
                <div className="text-xs text-slate-400">VCM Status</div>
                <div className="font-mono text-xs font-semibold text-slate-100 mt-1 truncate">
                  {vcmLabel}
                </div>
              </div>
            </div>

            <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg divide-y divide-[#18202E]">
              <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="text-slate-400">Coolant Temp</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    coolantHigh ? 'text-red-400' : 'text-slate-100'
                  }`}
                >
                  {displayTemp(telemetry.coolantTempF)}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="text-slate-400">Battery Voltage</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    voltageLow ? 'text-amber-400' : 'text-slate-100'
                  }`}
                >
                  {telemetry.batteryVolts !== null ? `${telemetry.batteryVolts.toFixed(1)} V` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="text-slate-400">Intake Air Temp</span>
                <span className="font-mono font-semibold text-slate-100 tabular-nums">
                  {displayTemp(telemetry.intakeTempF)}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="text-slate-400">Engine Load</span>
                <span className="font-mono font-semibold text-slate-100 tabular-nums">
                  {telemetry.engineLoadPct !== null ? `${telemetry.engineLoadPct}%` : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="text-slate-400">GPS Heading</span>
                <span className="font-mono font-semibold text-slate-100 tabular-nums">
                  {headingToCardinal(telemetry.gpsHeadingDeg)}
                </span>
              </div>
            </div>

            <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg px-4 py-3">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-slate-400">Throttle Position</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {telemetry.throttlePct !== null ? `${telemetry.throttlePct}%` : '—'}
                </span>
              </div>
              <div className="h-2 w-full bg-[#18202E] rounded overflow-hidden">
                <div
                  className="h-full bg-[#C8102E] transition-all duration-150"
                  style={{ width: `${telemetry.throttlePct ?? 0}%` }}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 flex justify-center">
            <SpeedometerDial
              speed={displaySpeed}
              unitLabel={speedUnit}
              sourceLabel={speedSourceLabel}
            />
          </div>
        </div>
      </section>

      {/* Live Hardware Connections + Quick Module Launchers */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hardware Interface Controls */}
        <div className="lg:col-span-7 bg-[#0F141C] border border-[#1E2736] rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Live Vehicle Sensors &amp; Bluetooth
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Connect a real BLE ELM327 OBD-II adapter, pair HandsFreeLink via the Android companion bridge, or enable live device GPS for speed and navigation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onConnectObd}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#C8102E] hover:bg-[#A60D26] text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Bluetooth className="w-4 h-4" aria-hidden="true" />
              Connect BLE OBD-II
            </button>

            <button
              type="button"
              onClick={onPairHandsFreeLink}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448] transition-colors whitespace-nowrap cursor-pointer"
            >
              Pair HandsFreeLink
            </button>

            <button
              type="button"
              onClick={onToggleGps}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                telemetry.gpsActive
                  ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-600/30'
                  : 'bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border-[#283448]'
              }`}
            >
              <LocateFixed className="w-4 h-4" aria-hidden="true" />
              {telemetry.gpsActive ? 'Stop Live GPS' : 'Enable Live GPS'}
            </button>
          </div>

          {(btError || gpsError) && (
            <div role="alert" className="text-xs text-amber-400 bg-[#0A0D12] border border-amber-500/30 rounded-lg px-3.5 py-2.5">
              {btError || gpsError}
            </div>
          )}

          {/* ECU Trouble Codes (Real Mode 03 Data Only) */}
          <div className="border-t border-[#1E2736] pt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-300">ECU Trouble Codes (Mode 03)</h3>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {telemetry.dtcCodes.length} active
              </span>
            </div>

            {telemetry.dtcCodes.length === 0 ? (
              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg px-4 py-3 text-xs text-slate-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  {telemetry.obdConnected
                    ? 'No active diagnostic trouble codes reported by ECU.'
                    : 'Connect an ELM327 BLE OBD-II adapter to query stored fault codes.'}
                </span>
              </div>
            ) : (
              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg px-4 py-3 font-mono text-xs text-amber-400 flex flex-wrap gap-3">
                {telemetry.dtcCodes.map((code) => (
                  <span key={code}>{code}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cockpit Subsystem Launchers */}
        <div className="lg:col-span-5 bg-[#0F141C] border border-[#1E2736] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            Cockpit Modules
          </h2>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('maps')}
              className="w-full text-left p-4 rounded-lg bg-[#0A0D12] hover:bg-[#141B27] border border-[#1C2433] transition-colors flex items-start gap-3.5 cursor-pointer"
            >
              <MapPin className="w-5 h-5 text-[#E11D48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">Google Maps Navigation</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Live destination search, driving routes, distance, and GPS tracking.
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('audio')}
              className="w-full text-left p-4 rounded-lg bg-[#0A0D12] hover:bg-[#141B27] border border-[#1C2433] transition-colors flex items-start gap-3.5 cursor-pointer"
            >
              <Music className="w-5 h-5 text-[#E11D48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">Cabin Audio &amp; 5-Band EQ</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Local media playback, ELS Surround equalizer, and Android media remote.
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('mods')}
              className="w-full text-left p-4 rounded-lg bg-[#0A0D12] hover:bg-[#141B27] border border-[#1C2433] transition-colors flex items-start gap-3.5 cursor-pointer"
            >
              <Wrench className="w-5 h-5 text-[#E11D48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-slate-100">Car Mod Calibration</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  VCM muzzler, KTuner redline/VTEC points, tire size scaling, and mod log.
                </div>
              </div>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
