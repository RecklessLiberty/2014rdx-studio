import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, Sun, X } from 'lucide-react';

interface PWAInstallModalProps {
  open: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  onClose: () => void;
  onInstallPwa: () => Promise<boolean>;
  onDownloadAndroidZip: () => void;
  onToggleWakeLock: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  open,
  isInstallable,
  isIOS,
  wakeLockActive,
  wakeLockSupported,
  onClose,
  onInstallPwa,
  onDownloadAndroidZip,
  onToggleWakeLock,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!open) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
    } catch {
      // Ignore clipboard restriction
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-android-title"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="bg-[#111620] border border-[#253044] rounded-xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="install-android-title"
              className="font-display text-lg font-semibold text-white flex items-center gap-2"
            >
              <Smartphone className="w-5 h-5 text-[#E11D48]" aria-hidden="true" />
              <span>Install on Your Android Phone</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Launch 2014 RDX Companion fullscreen from your phone home screen or compile the native HandsFreeLink auto-wake APK.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="text-slate-400 hover:text-white p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Option 1: Direct Home-Screen Android App (PWA) */}
        <div className="bg-[#0A0D12] border border-[#1E2736] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-100">
              1. Instant Android Phone App (No PC Required)
            </h3>
            {isInstallable && (
              <button
                type="button"
                onClick={() => void onInstallPwa()}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#C8102E] hover:bg-[#A60D26] text-white whitespace-nowrap cursor-pointer"
              >
                Install Now
              </button>
            )}
          </div>

          {isIOS ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              In Safari, tap the <strong className="text-slate-200">Share</strong> button and choose{' '}
              <strong className="text-slate-200">Add to Home Screen</strong> to launch as a standalone app.
            </p>
          ) : (
            <ol className="text-xs text-slate-400 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>
                Open this app URL in <strong className="text-slate-200">Chrome on your Android phone</strong>.
              </li>
              <li>
                Tap <strong className="text-slate-200">Install App</strong> (or Chrome menu <strong className="text-slate-200">⋮ → Add to Home screen → Install</strong>).
              </li>
              <li>
                Launch <strong className="text-slate-200">RDX Dash</strong> directly from your Android app drawer with offline caching and full GPS/BLE support.
              </li>
            </ol>
          )}

          {appUrl && (
            <div className="flex items-center justify-between gap-2 bg-[#111620] border border-[#1E2736] rounded-md px-3 py-2">
              <code className="text-xs font-mono text-slate-300 truncate">{appUrl}</code>
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white shrink-0 cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Option 2: Native Android Source Project (Compiles to .apk) */}
        <div className="bg-[#0A0D12] border border-[#1E2736] rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-100">
                2. Build Native .APK (HandsFreeLink Auto-Wake)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Web apps cannot compile signed <code className="text-slate-300">.apk</code> binaries in-browser. This <code className="text-slate-300">.zip</code> contains the Kotlin source plus a <code className="text-slate-300">build-apk.yml</code> GitHub Actions workflow to compile <code className="text-slate-300">app-debug.apk</code> in the cloud or in Android Studio.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onDownloadAndroidZip();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Source (.zip)
            </button>
          </div>
        </div>

        {/* Dash Mount Wake Lock */}
        {wakeLockSupported && (
          <div className="flex items-center justify-between pt-1 border-t border-[#1E2736]">
            <div className="text-xs text-slate-400">
              Prevent phone screen sleep while dash-mounted
            </div>
            <button
              type="button"
              onClick={onToggleWakeLock}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                wakeLockActive
                  ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-[#161E2B] text-slate-200 border-[#283448] hover:bg-[#1E2839]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              {wakeLockActive ? 'Screen Awake On' : 'Keep Screen On'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
