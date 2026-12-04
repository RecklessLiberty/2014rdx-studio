export type GearPosition = '—' | 'P' | 'R' | 'N' | 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6';

export interface LiveRdxTelemetry {
  btConnected: boolean;
  btDeviceName: string | null;
  obdConnected: boolean;
  obdDeviceName: string | null;
  gpsActive: boolean;
  gpsLat: number | null;
  gpsLng: number | null;
  gpsHeadingDeg: number | null;
  gpsAccuracyMeters: number | null;
  rpm: number | null;
  speedMph: number | null;
  speedSource: 'obd' | 'gps' | null;
  coolantTempF: number | null;
  batteryVolts: number | null;
  intakeTempF: number | null;
  throttlePct: number | null;
  engineLoadPct: number | null;
  dtcCodes: string[];
  lastUpdatedIso: string | null;
}

export const RDX_J35Z2_MAX_RPM = 8000;

export const EMPTY_TELEMETRY: LiveRdxTelemetry = {
  btConnected: false,
  btDeviceName: null,
  obdConnected: false,
  obdDeviceName: null,
  gpsActive: false,
  gpsLat: null,
  gpsLng: null,
  gpsHeadingDeg: null,
  gpsAccuracyMeters: null,
  rpm: null,
  speedMph: null,
  speedSource: null,
  coolantTempF: null,
  batteryVolts: null,
  intakeTempF: null,
  throttlePct: null,
  engineLoadPct: null,
  dtcCodes: [],
  lastUpdatedIso: null,
};

/**
 * Converts GPS speed in meters/second to MPH.
 */
export function metersPerSecToMph(mps: number | null): number | null {
  if (mps === null || !Number.isFinite(mps) || mps < 0) return null;
  return Math.round(mps * 2.236936);
}

/**
 * Converts Fahrenheit to Celsius.
 */
export function fahrenheitToCelsius(tempF: number): number {
  return Math.round(((tempF - 32) * 5) / 9);
}

/**
 * Converts MPH to KM/H.
 */
export function mphToKmh(mph: number): number {
  return Math.round(mph * 1.60934);
}

/**
 * Formats compass heading degrees into 8-point cardinal label.
 */
export function headingToCardinal(deg: number | null): string {
  if (deg === null || !Number.isFinite(deg)) return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 45) % 8];
}

/**
 * Estimates 2014 RDX 6-speed automatic gear from real speed & RPM ratio when both are live.
 */
export function estimateGearFromLiveSensors(
  speedMph: number | null,
  rpm: number | null
): GearPosition {
  if (speedMph === null || rpm === null) return '—';
  if (speedMph < 1) return rpm > 400 ? 'P' : '—';
  if (rpm <= 0) return '—';

  const ratio = rpm / speedMph;
  if (ratio > 115) return 'D1';
  if (ratio > 74) return 'D2';
  if (ratio > 52) return 'D3';
  if (ratio > 39) return 'D4';
  if (ratio > 30) return 'D5';
  return 'D6';
}

export interface ParsedObdUpdate {
  rpm?: number;
  speedMph?: number;
  coolantTempF?: number;
  intakeTempF?: number;
  throttlePct?: number;
  engineLoadPct?: number;
  batteryVolts?: number;
  dtcCodes?: string[];
}

/**
 * Parses standard ELM327 OBD-II Mode 01 & Mode 03 ASCII hex responses into live metrics.
 * Examples:
 *  - "41 0C 0B B8" -> RPM = ((0x0B * 256) + 0xB8) / 4 = 750
 *  - "41 0D 40"    -> Speed = 64 km/h -> 40 mph
 *  - "41 05 7B"    -> Coolant = (123 - 40) °C -> 181 °F
 *  - "41 0F 44"    -> IAT = (68 - 40) °C -> 82 °F
 *  - "41 11 40"    -> Throttle = 25%
 *  - "41 04 80"    -> Load = 50%
 *  - "41 42 37 14" -> Module Voltage = ((0x37 * 256) + 0x14) / 1000 = 14.1 V
 *  - "14.2V"       -> ATRV battery voltage response
 */
export function parseElm327Response(raw: string): ParsedObdUpdate {
  const cleaned = raw.replace(/\r|\n|>/g, ' ').trim().toUpperCase();
  if (!cleaned || cleaned.includes('NO DATA') || cleaned.includes('UNABLE TO CONNECT')) {
    return {};
  }

  // ATRV battery voltage format e.g. "14.1V"
  const voltMatch = cleaned.match(/^(\d{1,2}\.\d)V$/);
  if (voltMatch) {
    return { batteryVolts: Number(voltMatch[1]) };
  }

  const tokens = cleaned.split(/\s+/).filter((t) => /^[0-9A-F]{2}$/.test(t));
  if (tokens.length < 3) return {};

  const mode = tokens[0];

  // Mode 01 live PIDs (response header 41)
  if (mode === '41') {
    const pid = tokens[1];
    const A = parseInt(tokens[2], 16);
    const B = tokens.length >= 4 ? parseInt(tokens[3], 16) : 0;

    switch (pid) {
      case '0C':
        if (tokens.length >= 4) {
          return { rpm: Math.round(((A * 256) + B) / 4) };
        }
        return {};
      case '0D':
        return { speedMph: Math.round(A * 0.621371) };
      case '05': {
        const tempC = A - 40;
        return { coolantTempF: Math.round((tempC * 9) / 5 + 32) };
      }
      case '0F': {
        const tempC = A - 40;
        return { intakeTempF: Math.round((tempC * 9) / 5 + 32) };
      }
      case '11':
        return { throttlePct: Math.round((A * 100) / 255) };
      case '04':
        return { engineLoadPct: Math.round((A * 100) / 255) };
      case '42':
        if (tokens.length >= 4) {
          return { batteryVolts: Number((((A * 256) + B) / 1000).toFixed(1)) };
        }
        return {};
      default:
        return {};
    }
  }

  // Mode 03 stored DTCs (response header 43)
  if (mode === '43') {
    const prefixMap = ['P', 'C', 'B', 'U'];
    const codes: string[] = [];
    for (let i = 1; i + 1 < tokens.length; i += 2) {
      const b1 = parseInt(tokens[i], 16);
      const b2 = parseInt(tokens[i + 1], 16);
      if (b1 === 0 && b2 === 0) continue;
      const letter = prefixMap[(b1 & 0xc0) >> 6];
      const d1 = (b1 & 0x30) >> 4;
      const d2 = (b1 & 0x0f).toString(16).toUpperCase();
      const d3 = ((b2 & 0xf0) >> 4).toString(16).toUpperCase();
      const d4 = (b2 & 0x0f).toString(16).toUpperCase();
      codes.push(`${letter}${d1}${d2}${d3}${d4}`);
    }
    return { dtcCodes: codes };
  }

  return {};
}
