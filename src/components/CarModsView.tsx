import React, { useState } from 'react';
import { Plus, Trash2, Wrench } from 'lucide-react';
import {
  applyEcuPreset,
  CarModConfig,
  computeTireDiameterMm,
  computeTireSpeedFactor,
  EcuCalibration,
  ExhaustSetup,
  IntakeSetup,
  ModLogItem,
  STOCK_RDX_TIRE,
  VcmHardware,
} from '../utils/carMods';

interface CarModsViewProps {
  config: CarModConfig;
  onChange: (next: CarModConfig) => void;
}

export const CarModsView: React.FC<CarModsViewProps> = ({ config, onChange }) => {
  const [partName, setPartName] = useState('');
  const [category, setCategory] = useState<ModLogItem['category']>('Engine');
  const [installDate, setInstallDate] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const stockDiameter = computeTireDiameterMm(STOCK_RDX_TIRE);
  const currentDiameter = computeTireDiameterMm(config.tireSpec);
  const speedFactor = computeTireSpeedFactor(config.tireSpec);
  const speedDeltaPct = Number(((speedFactor - 1) * 100).toFixed(2));

  const handleAddMod = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = partName.trim();
    if (!trimmedName) {
      setFormError('Enter a modification or part name before adding.');
      return;
    }
    setFormError(null);
    const entry: ModLogItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      partName: trimmedName,
      category,
      installDate: installDate.trim() || new Date().toISOString().slice(0, 10),
      notes: notes.trim(),
    };
    onChange({
      ...config,
      installedMods: [entry, ...config.installedMods],
    });
    setPartName('');
    setNotes('');
  };

  const handleDeleteMod = (id: string) => {
    onChange({
      ...config,
      installedMods: config.installedMods.filter((m) => m.id !== id),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 Cols: Hardware Calibration & ECU / VCM / Tire Tuning */}
      <section className="lg:col-span-7 space-y-6">
        <div className="bg-[#0F141C] border border-[#1E2736] rounded-xl p-6 space-y-6">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              2014 Acura RDX Mod &amp; Gauge Calibration
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Changes persist locally and update your live tachometer redline, VTEC threshold, shift light, VCM status, and speedometer tire scaling.
            </p>
          </div>

          {/* Display Units & VCM Hardware */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 border-t border-[#1E2736] pt-5">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2">
                Cluster Measurement Units
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0A0D12] border border-[#1C2433] rounded-lg">
                <button
                  type="button"
                  onClick={() => onChange({ ...config, units: 'imperial' })}
                  className={`px-3 py-2 text-xs font-medium rounded-md cursor-pointer ${
                    config.units === 'imperial'
                      ? 'bg-[#1D2738] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Imperial (MPH · °F)
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...config, units: 'metric' })}
                  className={`px-3 py-2 text-xs font-medium rounded-md cursor-pointer ${
                    config.units === 'metric'
                      ? 'bg-[#1D2738] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Metric (KM/H · °C)
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="vcm-select" className="block text-xs font-medium text-slate-400 mb-2">
                VCM Cylinder Management Hardware
              </label>
              <select
                id="vcm-select"
                value={config.vcmHardware}
                onChange={(e) => onChange({ ...config, vcmHardware: e.target.value as VcmHardware })}
                className="w-full px-3 py-2.5 text-sm bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C8102E]/60"
              >
                <option value="stock">Stock VCM Active (3 / 4 / 6 Cyl)</option>
                <option value="svcm_muzzler">S-VCM Controller Installed (Full-Time 6-Cyl)</option>
                <option value="vcm_tuner_2">VCM Tuner II Installed (Full-Time 6-Cyl)</option>
              </select>
            </div>
          </div>

          {/* ECU / KTuner Calibration */}
          <div className="border-t border-[#1E2736] pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  ECU Calibration &amp; Shift Light
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Match your J35Z2 KTuner flash or dial in custom RPM alerts.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.shiftLightEnabled}
                  onChange={(e) => onChange({ ...config, shiftLightEnabled: e.target.checked })}
                  className="accent-[#C8102E] w-4 h-4 cursor-pointer"
                />
                <span>Shift Light Alert</span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#0A0D12] border border-[#1C2433] rounded-lg">
              {(
                [
                  { id: 'stock', label: 'Stock OEM' },
                  { id: 'ktuner_91', label: 'KTuner 91' },
                  { id: 'ktuner_93', label: 'KTuner 93' },
                  { id: 'custom', label: 'Custom' },
                ] as { id: EcuCalibration; label: string }[]
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange(applyEcuPreset(config, preset.id))}
                  className={`px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    config.ecuCalibration === preset.id
                      ? 'bg-[#1D2738] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-3.5 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="redline-rpm" className="text-slate-400">Redline</label>
                  <span className="font-mono text-slate-100 tabular-nums">{config.redlineRpm} RPM</span>
                </div>
                <input
                  id="redline-rpm"
                  type="range"
                  min={6200}
                  max={7400}
                  step={100}
                  value={config.redlineRpm}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      ecuCalibration: 'custom',
                      redlineRpm: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#C8102E] cursor-pointer"
                />
              </div>

              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-3.5 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="vtec-rpm" className="text-slate-400">VTEC Point</label>
                  <span className="font-mono text-slate-100 tabular-nums">{config.vtecEngageRpm} RPM</span>
                </div>
                <input
                  id="vtec-rpm"
                  type="range"
                  min={3800}
                  max={5400}
                  step={100}
                  value={config.vtecEngageRpm}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      ecuCalibration: 'custom',
                      vtecEngageRpm: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#C8102E] cursor-pointer"
                />
              </div>

              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-3.5 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="shift-rpm" className="text-slate-400">Shift Light</label>
                  <span className="font-mono text-slate-100 tabular-nums">{config.shiftLightRpm} RPM</span>
                </div>
                <input
                  id="shift-rpm"
                  type="range"
                  min={5500}
                  max={7300}
                  step={100}
                  value={config.shiftLightRpm}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      ecuCalibration: 'custom',
                      shiftLightRpm: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#C8102E] cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Bolt-On Hardware & Safety Thresholds */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#1E2736] pt-5">
            <div>
              <label htmlFor="intake-select" className="block text-xs font-medium text-slate-400 mb-1.5">
                Intake System
              </label>
              <select
                id="intake-select"
                value={config.intakeSetup}
                onChange={(e) => onChange({ ...config, intakeSetup: e.target.value as IntakeSetup })}
                className="w-full px-3 py-2 text-sm bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100"
              >
                <option value="stock">OEM Airbox</option>
                <option value="short_ram">Short Ram Intake</option>
                <option value="cold_air">Cold Air Intake (Takeda / AEM)</option>
              </select>
            </div>

            <div>
              <label htmlFor="exhaust-select" className="block text-xs font-medium text-slate-400 mb-1.5">
                Exhaust &amp; J-Pipe
              </label>
              <select
                id="exhaust-select"
                value={config.exhaustSetup}
                onChange={(e) => onChange({ ...config, exhaustSetup: e.target.value as ExhaustSetup })}
                className="w-full px-3 py-2 text-sm bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100"
              >
                <option value="stock">OEM Exhaust &amp; Pre-Cats</option>
                <option value="jpipe">Aftermarket J-Pipe (RV6 / ATLP)</option>
                <option value="pcd_jpipe">High-Flow Pre-Cats + J-Pipe</option>
                <option value="catback">Full Cat-Back System</option>
              </select>
            </div>

            <div>
              <label htmlFor="coolant-warn" className="block text-xs font-medium text-slate-400 mb-1.5">
                High Coolant Warning (°F)
              </label>
              <input
                id="coolant-warn"
                type="number"
                min={195}
                max={240}
                value={config.coolantWarnF}
                onChange={(e) => onChange({ ...config, coolantWarnF: Number(e.target.value) || 215 })}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="volt-warn" className="block text-xs font-medium text-slate-400 mb-1.5">
                Low Battery Warning (V)
              </label>
              <input
                id="volt-warn"
                type="number"
                step={0.1}
                min={10.5}
                max={13.0}
                value={config.lowVoltageWarn}
                onChange={(e) => onChange({ ...config, lowVoltageWarn: Number(e.target.value) || 12.0 })}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 tabular-nums"
              />
            </div>
          </div>

          {/* Tire & Wheel Speedometer Calibration */}
          <div className="border-t border-[#1E2736] pt-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-100">
                Tire Size Speedometer Calibration
              </h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                OEM 235/60R18 ({stockDiameter} mm) → Current {currentDiameter} mm ({speedDeltaPct >= 0 ? `+${speedDeltaPct}` : speedDeltaPct}%)
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="tire-width" className="block text-xs text-slate-400 mb-1">
                  Width (mm)
                </label>
                <input
                  id="tire-width"
                  type="number"
                  min={195}
                  max={295}
                  step={5}
                  value={config.tireSpec.widthMm}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      tireSpec: { ...config.tireSpec, widthMm: Number(e.target.value) || 235 },
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="tire-aspect" className="block text-xs text-slate-400 mb-1">
                  Aspect Ratio (%)
                </label>
                <input
                  id="tire-aspect"
                  type="number"
                  min={30}
                  max={75}
                  step={5}
                  value={config.tireSpec.aspectRatio}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      tireSpec: { ...config.tireSpec, aspectRatio: Number(e.target.value) || 60 },
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="tire-rim" className="block text-xs text-slate-400 mb-1">
                  Rim (in)
                </label>
                <input
                  id="tire-rim"
                  type="number"
                  min={16}
                  max={22}
                  step={1}
                  value={config.tireSpec.rimInches}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      tireSpec: { ...config.tireSpec, rimInches: Number(e.target.value) || 18 },
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right 5 Cols: User-Entered Installed Mods Log (Zero Fake Data) */}
      <aside className="lg:col-span-5 bg-[#0F141C] border border-[#1E2736] rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-100 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-[#E11D48]" aria-hidden="true" />
            <span>Installed Mod Log</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Track your actual 2014 RDX upgrades and install dates locally.
          </p>
        </div>

        <form onSubmit={handleAddMod} className="space-y-3 bg-[#0A0D12] border border-[#1C2433] rounded-lg p-4">
          <div>
            <label htmlFor="mod-part-name" className="block text-xs text-slate-400 mb-1">
              Part / Modification Name
            </label>
            <input
              id="mod-part-name"
              type="text"
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              placeholder="e.g. VCM Tuner II, Progress Rear Sway Bar"
              className="w-full px-3 py-2 text-sm bg-[#0F141C] border border-[#232D3F] rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C8102E]/50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mod-category" className="block text-xs text-slate-400 mb-1">
                Category
              </label>
              <select
                id="mod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ModLogItem['category'])}
                className="w-full px-3 py-2 text-sm bg-[#0F141C] border border-[#232D3F] rounded-lg text-slate-100"
              >
                <option value="Engine">Engine</option>
                <option value="Exhaust">Exhaust</option>
                <option value="Suspension">Suspension</option>
                <option value="Audio">Audio</option>
                <option value="Electronics">Electronics</option>
                <option value="Wheels & Tires">Wheels &amp; Tires</option>
              </select>
            </div>
            <div>
              <label htmlFor="mod-date" className="block text-xs text-slate-400 mb-1">
                Install Date
              </label>
              <input
                id="mod-date"
                type="date"
                value={installDate}
                onChange={(e) => setInstallDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0F141C] border border-[#232D3F] rounded-lg text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mod-notes" className="block text-xs text-slate-400 mb-1">
              Notes (Optional)
            </label>
            <input
              id="mod-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Torque spec, mileage, or calibration note"
              className="w-full px-3 py-2 text-sm bg-[#0F141C] border border-[#232D3F] rounded-lg text-slate-100 placeholder:text-slate-600"
            />
          </div>

          {formError && (
            <div role="alert" className="text-xs text-red-400">
              {formError}
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#161E2B] hover:bg-[#1E2839] border border-[#283448] text-slate-100 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Modification
          </button>
        </form>

        {config.installedMods.length === 0 ? (
          <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-5 text-xs text-slate-400 leading-relaxed">
            No modifications logged yet. Add your installed parts above to keep your 2014 RDX build sheet alongside your telemetry profile.
          </div>
        ) : (
          <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg divide-y divide-[#18202E]">
            {config.installedMods.map((mod) => (
              <div key={mod.id} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-100">{mod.partName}</div>
                  <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                    {mod.category} · {mod.installDate}
                  </div>
                  {mod.notes && (
                    <div className="text-xs text-slate-400 mt-1">{mod.notes}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteMod(mod.id)}
                  aria-label={`Remove ${mod.partName}`}
                  className="p-1.5 text-slate-500 hover:text-red-400 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
};
