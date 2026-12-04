import test from 'node:test';
import assert from 'node:assert/strict';
import {
  estimateGearFromLiveSensors,
  headingToCardinal,
  metersPerSecToMph,
  parseElm327Response,
} from './telemetry';
import {
  applyEcuPreset,
  computeTireDiameterMm,
  computeTireSpeedFactor,
  DEFAULT_CAR_MOD_CONFIG,
  STOCK_RDX_TIRE,
} from './carMods';
import {
  DEFAULT_ANDROID_CONFIG,
  generateAndroidProjectFiles,
  validatePackageName,
} from './androidProject';
import { buildZipArchive, crc32 } from './zipBuilder';

test('parseElm327Response decodes real OBD-II Mode 01 PIDs, ATRV voltage, and Mode 03 DTCs', () => {
  assert.deepEqual(parseElm327Response('41 0C 0B B8'), { rpm: 750 });
  assert.deepEqual(parseElm327Response('41 0D 64'), { speedMph: 62 });
  assert.deepEqual(parseElm327Response('41 05 7B'), { coolantTempF: 181 });
  assert.deepEqual(parseElm327Response('41 42 37 14'), { batteryVolts: 14.1 });
  assert.deepEqual(parseElm327Response('14.2V'), { batteryVolts: 14.2 });
  assert.deepEqual(parseElm327Response('43 04 20 01 71'), { dtcCodes: ['P0420', 'P0171'] });
  assert.deepEqual(parseElm327Response('NO DATA'), {});
});

test('GPS conversion and live gear estimation handle null and live sensor readings', () => {
  assert.equal(metersPerSecToMph(null), null);
  assert.equal(metersPerSecToMph(26.8224), 60);
  assert.equal(headingToCardinal(null), '—');
  assert.equal(headingToCardinal(90), 'E');
  assert.equal(estimateGearFromLiveSensors(null, null), '—');
  assert.equal(estimateGearFromLiveSensors(0, 720), 'P');
  assert.equal(estimateGearFromLiveSensors(65, 1850), 'D6');
});

test('carMods tire calibration and ECU presets compute accurate values', () => {
  const stockDiam = computeTireDiameterMm(STOCK_RDX_TIRE);
  assert.equal(stockDiam, 739.2);
  assert.equal(computeTireSpeedFactor(STOCK_RDX_TIRE), 1);

  const largerFactor = computeTireSpeedFactor({ widthMm: 255, aspectRatio: 55, rimInches: 19 });
  assert.ok(largerFactor > 1.02 && largerFactor < 1.05);

  const ktuner93 = applyEcuPreset(DEFAULT_CAR_MOD_CONFIG, 'ktuner_93');
  assert.equal(ktuner93.redlineRpm, 7200);
  assert.equal(ktuner93.vtecEngageRpm, 4500);
});

test('generateAndroidProjectFiles omits demo mode and includes native audio & GPS bridges', () => {
  assert.equal(validatePackageName('com.acura.rdxcompanion'), true);
  assert.equal(validatePackageName('Invalid..Package'), false);

  const files = generateAndroidProjectFiles(DEFAULT_ANDROID_CONFIG);
  assert.equal(files.length, 11);

  const main = files.find((f) => f.id === 'main-activity');
  const html = files.find((f) => f.id === 'companion-html');
  const manifest = files.find((f) => f.id === 'manifest');
  const ci = files.find((f) => f.id === 'github-actions');
  const readme = files.find((f) => f.id === 'readme');

  assert.ok(main?.content.includes('fun sendMediaKey(action: String)'));
  assert.ok(main?.content.includes('LOCAL_ASSET_URL'));
  assert.ok(manifest?.content.includes('ACCESS_FINE_LOCATION'));
  assert.ok(manifest?.content.includes('android.permission.INTERNET'));
  assert.ok(html?.content.includes("window.addEventListener('rdx-bluetooth-state'"));
  assert.equal(html?.content.includes('toggleDemoMode'), false);
  assert.ok(ci?.content.includes('gradle assembleDebug'));
  assert.ok(ci?.content.includes('app-debug.apk'));
  assert.ok(readme?.content.includes('GitHub Actions'));
});

test('buildZipArchive produces valid PKZIP binary signatures and IEEE CRC-32', () => {
  const helloBytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(helloBytes), 0xcbf43926);

  const zip = buildZipArchive([
    { path: 'RdxCompanion/README.txt', content: '2014 Acura RDX' },
    { path: 'RdxCompanion/app/build.gradle.kts', content: 'plugins {}' },
  ]);

  const view = new DataView(zip.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(zip.length - 12, true), 2);
});
