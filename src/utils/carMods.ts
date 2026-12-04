export type UnitSystem = 'imperial' | 'metric';
export type VcmHardware = 'stock' | 'svcm_muzzler' | 'vcm_tuner_2';
export type EcuCalibration = 'stock' | 'ktuner_91' | 'ktuner_93' | 'custom';
export type IntakeSetup = 'stock' | 'short_ram' | 'cold_air';
export type ExhaustSetup = 'stock' | 'jpipe' | 'pcd_jpipe' | 'catback';

export interface TireSpec {
  widthMm: number;
  aspectRatio: number;
  rimInches: number;
}

export interface ModLogItem {
  id: string;
  partName: string;
  category: 'Engine' | 'Exhaust' | 'Suspension' | 'Audio' | 'Electronics' | 'Wheels & Tires';
  installDate: string;
  notes: string;
}

export interface CarModConfig {
  units: UnitSystem;
  vcmHardware: VcmHardware;
  ecuCalibration: EcuCalibration;
  redlineRpm: number;
  vtecEngageRpm: number;
  shiftLightRpm: number;
  shiftLightEnabled: boolean;
  intakeSetup: IntakeSetup;
  exhaustSetup: ExhaustSetup;
  tireSpec: TireSpec;
  coolantWarnF: number;
  lowVoltageWarn: number;
  installedMods: ModLogItem[];
}

export const STOCK_RDX_TIRE: TireSpec = {
  widthMm: 235,
  aspectRatio: 60,
  rimInches: 18,
};

export const DEFAULT_CAR_MOD_CONFIG: CarModConfig = {
  units: 'imperial',
  vcmHardware: 'stock',
  ecuCalibration: 'stock',
  redlineRpm: 6800,
  vtecEngageRpm: 4800,
  shiftLightRpm: 6500,
  shiftLightEnabled: true,
  intakeSetup: 'stock',
  exhaustSetup: 'stock',
  tireSpec: { ...STOCK_RDX_TIRE },
  coolantWarnF: 215,
  lowVoltageWarn: 12.0,
  installedMods: [],
};

export const CAR_MODS_STORAGE_KEY = 'rdx_companion_car_mods_v2';

/**
 * Computes overall tire outer diameter in millimeters.
 */
export function computeTireDiameterMm(spec: TireSpec): number {
  const sidewallMm = spec.widthMm * (spec.aspectRatio / 100);
  const rimMm = spec.rimInches * 25.4;
  return Number((rimMm + 2 * sidewallMm).toFixed(1));
}

/**
 * Computes speedometer multiplier comparing configured tire size against stock 235/60R18.
 */
export function computeTireSpeedFactor(spec: TireSpec): number {
  const stockDiam = computeTireDiameterMm(STOCK_RDX_TIRE);
  const actualDiam = computeTireDiameterMm(spec);
  if (stockDiam <= 0 || actualDiam <= 0) return 1;
  return Number((actualDiam / stockDiam).toFixed(4));
}

export function applyEcuPreset(config: CarModConfig, preset: EcuCalibration): CarModConfig {
  switch (preset) {
    case 'stock':
      return {
        ...config,
        ecuCalibration: 'stock',
        redlineRpm: 6800,
        vtecEngageRpm: 4800,
        shiftLightRpm: 6500,
      };
    case 'ktuner_91':
      return {
        ...config,
        ecuCalibration: 'ktuner_91',
        redlineRpm: 7000,
        vtecEngageRpm: 4600,
        shiftLightRpm: 6700,
      };
    case 'ktuner_93':
      return {
        ...config,
        ecuCalibration: 'ktuner_93',
        redlineRpm: 7200,
        vtecEngageRpm: 4500,
        shiftLightRpm: 6900,
      };
    case 'custom':
      return {
        ...config,
        ecuCalibration: 'custom',
      };
  }
}

export function loadCarModConfig(): CarModConfig {
  try {
    const raw = window.localStorage.getItem(CAR_MODS_STORAGE_KEY);
    if (!raw) return DEFAULT_CAR_MOD_CONFIG;
    const parsed = JSON.parse(raw) as Partial<CarModConfig>;
    return {
      ...DEFAULT_CAR_MOD_CONFIG,
      ...parsed,
      tireSpec: {
        ...STOCK_RDX_TIRE,
        ...(parsed.tireSpec ?? {}),
      },
      installedMods: Array.isArray(parsed.installedMods) ? parsed.installedMods : [],
    };
  } catch {
    return DEFAULT_CAR_MOD_CONFIG;
  }
}

export function saveCarModConfig(config: CarModConfig): void {
  try {
    window.localStorage.setItem(CAR_MODS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage write errors in restricted contexts
  }
}
