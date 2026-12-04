import React, { useEffect, useState } from 'react';
import { CheckSquare, Copy, Check, Square, Download } from 'lucide-react';

interface GuideStep {
  id: string;
  number: string;
  title: string;
  description: string;
  command?: string;
}

const STORAGE_KEY = 'rdx_companion_build_checklist_v1';

const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'step-1',
    number: '01.',
    title: 'Extract Project & Open in Android Studio on Ubuntu',
    description:
      'Download the complete project .zip archive or create a new Empty Views Activity project (Kotlin, Min SDK API 29 / Android 10) using package com.acura.rdxcompanion. Confirm acura_rdx_companion.html is located inside app/src/main/assets/.',
    command: 'unzip 2014-rdx-companion-android.zip -d ~/AndroidStudioProjects/RdxCompanion',
  },
  {
    id: 'step-2',
    number: '02.',
    title: 'Verify Manifest Permissions & Landscape Lock-Screen Flags',
    description:
      'Confirm AndroidManifest.xml includes CompanionDeviceManager presence permissions, SYSTEM_ALERT_WINDOW, WAKE_LOCK, and MainActivity flags showWhenLocked="true" and turnScreenOn="true".',
  },
  {
    id: 'step-3',
    number: '03.',
    title: 'Compile app-debug.apk (GitHub Actions Cloud or Android Studio)',
    description:
      'No Android Studio installed? Push the unzipped RdxCompanion folder to GitHub and download app-debug.apk from the Actions tab (build-apk.yml is pre-included). Or connect your phone via USB in Android Studio and press Shift + F10.',
    command: 'gradle assembleDebug && adb install -r app/build/outputs/apk/debug/app-debug.apk',
  },
  {
    id: 'step-4',
    number: '04.',
    title: 'Grant Overlay Permission & Associate HandsFreeLink',
    description:
      'Open 2014 RDX Companion once on your phone. Grant Bluetooth permissions, toggle on "Display over other apps" when prompted, then pick HandsFreeLink (or your BLE OBD-II adapter) in the Android Companion Device Picker.',
  },
  {
    id: 'step-5',
    number: '05.',
    title: 'Verify Hands-Free Ignition Auto-Launch',
    description:
      'Lock your phone screen and turn your 2014 Acura RDX ignition to Accessory or On. Within 2–4 seconds of HandsFreeLink pairing, RdxCompanionService wakes MainActivity over the lock screen and dispatches rdx-bluetooth-state.',
  },
];

interface BuildGuideViewProps {
  onDownloadZip: () => void;
}

export const BuildGuideView: React.FC<BuildGuideViewProps> = ({ onDownloadZip }) => {
  const [completed, setCompleted] = useState<Record<string, boolean>>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const [copiedCmdId, setCopiedCmdId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // Ignore storage write errors in restricted environments
    }
  }, [completed]);

  const toggleStep = (id: string) => {
    setCompleted((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedCount = GUIDE_STEPS.filter((s) => completed[s.id]).length;

  const handleCopyCommand = async (id: string, command: string) => {
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      // Ignore clipboard failure
    }
    setCopiedCmdId(id);
    window.setTimeout(() => setCopiedCmdId(null), 1800);
  };

  const progressPct = Math.round((completedCount / GUIDE_STEPS.length) * 100);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 space-y-6">
        <section className="bg-[#0F141C] border border-[#1E2736] rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-xl font-semibold text-slate-100">
                Ubuntu Build &amp; Ignition Auto-Launch Verification
              </h1>
              <p className="text-sm text-slate-400 mt-1 tabular-nums">
                Progress: {completedCount} of {GUIDE_STEPS.length} steps verified ({progressPct}%)
              </p>
            </div>
            <button
              type="button"
              onClick={onDownloadZip}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Project (.zip)
            </button>
          </div>
          <div className="h-1.5 w-full bg-[#18202E] rounded overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>

        <section className="bg-[#0F141C] border border-[#1E2736] rounded-xl divide-y divide-[#1C2433]">
          {GUIDE_STEPS.map((step) => {
            const isDone = Boolean(completed[step.id]);
            return (
              <div key={step.id} className="p-6 flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  aria-label={`Mark ${step.title} as ${isDone ? 'incomplete' : 'complete'}`}
                  className="mt-0.5 text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
                >
                  {isDone ? (
                    <CheckSquare className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Square className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {step.number}
                    </span>
                    <h2
                      className={`font-display text-base font-semibold ${
                        isDone ? 'text-slate-400 line-through' : 'text-slate-100'
                      }`}
                    >
                      {step.title}
                    </h2>
                  </div>
                  <p className="text-sm text-slate-400 leading-relaxed">{step.description}</p>

                  {step.command && (
                    <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <code className="text-xs font-mono text-slate-200 overflow-x-auto whitespace-nowrap">
                        {step.command}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyCommand(step.id, step.command!)}
                        aria-label={`Copy command for ${step.title}`}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white shrink-0 cursor-pointer"
                      >
                        {copiedCmdId === step.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </div>

      {/* Android 12+ Auto-Wake Architecture Reference */}
      <aside className="lg:col-span-4 bg-[#0F141C] border border-[#1E2736] rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-100">
            Android 12+ Lock-Screen Architecture
          </h2>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Modern Android restricts background BroadcastReceivers from opening Activities over the lock screen. This project combines two native exemptions for reliable hands-free startup:
          </p>
        </div>

        <div className="divide-y divide-[#1C2433] text-xs">
          <div className="py-3 space-y-1">
            <div className="font-mono font-semibold text-slate-200">CompanionDeviceManager</div>
            <p className="text-slate-400 leading-relaxed">
              Calls <code className="text-slate-300">startObservingDevicePresence()</code> so Android binds <code className="text-slate-300">RdxCompanionService</code> the instant HandsFreeLink or your BLE OBD-II adapter enters range.
            </p>
          </div>
          <div className="py-3 space-y-1">
            <div className="font-mono font-semibold text-slate-200">SYSTEM_ALERT_WINDOW</div>
            <p className="text-slate-400 leading-relaxed">
              Grants background activity launch exemption on Android 10–14 so <code className="text-slate-300">MainActivity</code> launches directly above the lock screen with <code className="text-slate-300">showWhenLocked</code> and <code className="text-slate-300">turnScreenOn</code>.
            </p>
          </div>
          <div className="py-3 space-y-1">
            <div className="font-mono font-semibold text-slate-200">WebView JS Bridge</div>
            <p className="text-slate-400 leading-relaxed">
              Exposes <code className="text-slate-300">window.AndroidRDX.triggerPairDialog()</code> and dispatches <code className="text-slate-300">rdx-bluetooth-state</code> events straight into <code className="text-slate-300">acura_rdx_companion.html</code>.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
};
