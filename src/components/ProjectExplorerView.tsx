import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree } from 'lucide-react';
import {
  AndroidProjectConfig,
  generateAndroidProjectFiles,
  validatePackageName,
} from '../utils/androidProject';

interface ProjectExplorerViewProps {
  config: AndroidProjectConfig;
  onConfigChange: (next: AndroidProjectConfig) => void;
  onDownloadZip: () => void;
}

export const ProjectExplorerView: React.FC<ProjectExplorerViewProps> = ({
  config,
  onConfigChange,
  onDownloadZip,
}) => {
  const files = useMemo(() => generateAndroidProjectFiles(config), [config]);
  const [selectedId, setSelectedId] = useState<string>('manifest');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeFile = files.find((f) => f.id === selectedId) ?? files[0];
  const pkgValid = validatePackageName(config.packageName);

  const handleCopyFile = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
    } catch {
      // Fallback for non-clipboard contexts
    }
    setCopiedId(activeFile.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownloadSingleFile = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.label;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadHtmlAsset = () => {
    const htmlFile = files.find((f) => f.id === 'companion-html');
    if (!htmlFile) return;
    const blob = new Blob([htmlFile.content], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'acura_rdx_companion.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Configuration Strip */}
      <section className="bg-[#0F141C] border border-[#1E2736] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              Native Android Source Project (Compiles to .APK)
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              Kotlin + CompanionDeviceManager + GitHub Actions Cloud APK Builder · Min SDK API {config.minSdk} (Android 10)
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadHtmlAsset}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Save acura_rdx_companion.html
            </button>
            <button
              type="button"
              onClick={onDownloadZip}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export All Files (.zip)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-[#1E2736] pt-4">
          <div>
            <label htmlFor="pkg-input" className="block text-xs font-medium text-slate-400 mb-1.5">
              Android Package Name
            </label>
            <input
              id="pkg-input"
              type="text"
              value={config.packageName}
              onChange={(e) => onConfigChange({ ...config, packageName: e.target.value })}
              className={`w-full px-3 py-2 text-sm font-mono bg-[#0A0D12] border rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C8102E]/50 ${
                pkgValid ? 'border-[#232D3F]' : 'border-red-500'
              }`}
            />
            {!pkgValid && (
              <p className="text-xs text-red-400 mt-1">
                Use reverse-domain format (e.g. com.acura.rdxcompanion).
              </p>
            )}
          </div>

          <div>
            <label htmlFor="label-input" className="block text-xs font-medium text-slate-400 mb-1.5">
              App Launcher Label
            </label>
            <input
              id="label-input"
              type="text"
              value={config.appLabel}
              onChange={(e) => onConfigChange({ ...config, appLabel: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C8102E]/50"
            />
          </div>

          <div>
            <label htmlFor="regex-input" className="block text-xs font-medium text-slate-400 mb-1.5">
              Bluetooth Device Filter Regex
            </label>
            <input
              id="regex-input"
              type="text"
              value={config.deviceFilterRegex}
              onChange={(e) => onConfigChange({ ...config, deviceFilterRegex: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C8102E]/50"
            />
          </div>
        </div>
      </section>

      {/* Master-Detail File Explorer & Source Viewer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Tree */}
        <aside className="lg:col-span-4 bg-[#0F141C] border border-[#1E2736] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E2736] bg-[#0C1017] flex items-center gap-2 text-xs font-semibold text-slate-300">
            <FolderTree className="w-4 h-4 text-slate-400" aria-hidden="true" />
            <span>RdxCompanion Project Files ({files.length})</span>
          </div>
          <nav aria-label="Android Studio project files" className="divide-y divide-[#18202E]">
            {files.map((file) => {
              const isActive = file.id === activeFile.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedId(file.id)}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-start gap-3 cursor-pointer ${
                    isActive
                      ? 'bg-[#172030] text-white'
                      : 'text-slate-300 hover:bg-[#131A26]'
                  }`}
                >
                  <FileCode2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isActive ? 'text-[#E11D48]' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{file.label}</div>
                    <div className="text-xs font-mono text-slate-500 truncate mt-0.5">
                      {file.path}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Code Viewer Pane */}
        <div className="lg:col-span-8 bg-[#0F141C] border border-[#1E2736] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#1E2736] bg-[#0C1017] flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono text-sm font-semibold text-slate-100 truncate">
                {activeFile.path}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{activeFile.summary}</div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyFile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448] transition-colors whitespace-nowrap cursor-pointer"
              >
                {copiedId === activeFile.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy File</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadSingleFile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save File</span>
              </button>
            </div>
          </div>

          <pre className="p-5 overflow-x-auto max-h-[560px] text-xs leading-relaxed font-mono text-slate-200 bg-[#0A0D12]">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </section>
    </div>
  );
};
