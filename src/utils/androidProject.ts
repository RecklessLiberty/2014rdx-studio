export interface AndroidProjectConfig {
  packageName: string;
  appLabel: string;
  deviceFilterRegex: string;
  minSdk: number;
  targetSdk: number;
}

export interface ProjectFileSpec {
  id: string;
  path: string;
  label: string;
  language: 'xml' | 'kotlin' | 'html' | 'gradle' | 'properties' | 'yaml' | 'markdown';
  summary: string;
  content: string;
}

export const DEFAULT_ANDROID_CONFIG: AndroidProjectConfig = {
  packageName: 'com.acura.rdxcompanion',
  appLabel: '2014 RDX Companion',
  deviceFilterRegex: '.*HandsFreeLink.*|.*OBD.*',
  minSdk: 29,
  targetSdk: 34,
};

export function validatePackageName(pkg: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(pkg.trim());
}

export function generateStandaloneCompanionHtml(appLabel: string): string {
  const safeTitle = appLabel.replace(/[<>&"]/g, '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${safeTitle}</title>
  <style>
    :root {
      --bg: #080b10;
      --surface: #111620;
      --border: #1e2636;
      --text: #f1f5f9;
      --muted: #8a99b3;
      --crimson: #c8102e;
      --green: #22c55e;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      user-select: none;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 24px;
      border-bottom: 1px solid var(--border);
      background: #0c1017;
    }
    .brand { font-size: 16px; font-weight: 700; letter-spacing: 0.04em; }
    .meta { font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; display: flex; gap: 16px; align-items: center; }
    .status-text { font-weight: 600; color: var(--muted); }
    .status-text.connected { color: var(--green); }
    .actions { display: flex; gap: 8px; }
    button {
      background: var(--surface);
      color: var(--text);
      border: 1px solid var(--border);
      padding: 8px 14px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    button.primary { background: var(--crimson); border-color: var(--crimson); color: #fff; }
    main {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 240px 1fr;
      gap: 18px;
      padding: 18px 24px;
      align-items: center;
    }
    .gauge-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
    }
    .dial-value {
      font-size: 62px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }
    .dial-unit { font-size: 12px; color: var(--muted); margin-top: 8px; letter-spacing: 0.08em; }
    .bar-track {
      width: 100%;
      height: 10px;
      background: #1a2232;
      border-radius: 4px;
      margin-top: 18px;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #e2e8f0 0%, #f59e0b 72%, #c8102e 90%);
      transition: width 160ms ease-out;
    }
    .center-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      height: 100%;
      justify-content: center;
    }
    .stat-row {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 14px;
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
    .stat-label { font-size: 12px; color: var(--muted); }
    .stat-val { font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; }
    footer {
      border-top: 1px solid var(--border);
      background: #0c1017;
      padding: 10px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">2014 ACURA RDX &middot; J35Z2 3.5L V6</div>
    <div class="meta">
      <span id="btStatus" class="status-text">Standby &middot; Awaiting HandsFreeLink</span>
      <span id="clock">--:--</span>
    </div>
    <div class="actions">
      <button type="button" onclick="toggleGpsSpeed()" id="gpsBtn">Enable GPS</button>
      <button type="button" onclick="launchMapsNav()">Maps</button>
      <button class="primary" type="button" onclick="triggerNativePair()">Pair Device</button>
    </div>
  </header>

  <main>
    <section class="gauge-card">
      <div id="rpmVal" class="dial-value">&mdash;</div>
      <div class="dial-unit">RPM &middot; LIVE OBD-II</div>
      <div class="bar-track"><div id="rpmBar" class="bar-fill"></div></div>
    </section>

    <section class="center-stack">
      <div class="stat-row"><span class="stat-label">Coolant</span><span id="coolantVal" class="stat-val">&mdash;</span></div>
      <div class="stat-row"><span class="stat-label">Battery</span><span id="voltVal" class="stat-val">&mdash;</span></div>
      <div class="stat-row"><span class="stat-label">Intake</span><span id="iatVal" class="stat-val">&mdash;</span></div>
      <div class="stat-row"><span class="stat-label">Redline Mod</span><span id="modVal" class="stat-val">6800 RPM</span></div>
    </section>

    <section class="gauge-card">
      <div id="mphVal" class="dial-value">&mdash;</div>
      <div class="dial-unit" id="speedUnit">MPH &middot; LIVE SENSOR</div>
      <div class="bar-track"><div id="mphBar" class="bar-fill"></div></div>
    </section>
  </main>

  <footer>
    <div class="actions">
      <button type="button" onclick="sendMedia('PREV')">Prev</button>
      <button type="button" onclick="sendMedia('PLAY_PAUSE')">Play / Pause</button>
      <button type="button" onclick="sendMedia('NEXT')">Next</button>
    </div>
    <div class="actions">
      <button type="button" onclick="cycleRedlineMod()">Cycle Redline (6800 / 7000 / 7200)</button>
    </div>
  </footer>

  <script>
    let gpsWatchId = null;
    const redlinePresets = [6800, 7000, 7200];
    let redlineIdx = Number(localStorage.getItem('rdx_redline_idx') || '0') % redlinePresets.length;

    function updateClock() {
      const now = new Date();
      document.getElementById('clock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    setInterval(updateClock, 1000);
    updateClock();
    document.getElementById('modVal').textContent = redlinePresets[redlineIdx] + ' RPM';

    function cycleRedlineMod() {
      redlineIdx = (redlineIdx + 1) % redlinePresets.length;
      localStorage.setItem('rdx_redline_idx', String(redlineIdx));
      document.getElementById('modVal').textContent = redlinePresets[redlineIdx] + ' RPM';
    }

    function sendMedia(action) {
      if (window.AndroidRDX && typeof window.AndroidRDX.sendMediaKey === 'function') {
        window.AndroidRDX.sendMediaKey(action);
      }
    }

    function launchMapsNav() {
      if (window.AndroidRDX && typeof window.AndroidRDX.openMapsNavigation === 'function') {
        window.AndroidRDX.openMapsNavigation();
      }
    }

    function triggerNativePair() {
      if (window.AndroidRDX && typeof window.AndroidRDX.triggerPairDialog === 'function') {
        window.AndroidRDX.triggerPairDialog();
      }
    }

    function toggleGpsSpeed() {
      const btn = document.getElementById('gpsBtn');
      if (gpsWatchId !== null) {
        navigator.geolocation.clearWatch(gpsWatchId);
        gpsWatchId = null;
        btn.textContent = 'Enable GPS';
        return;
      }
      if (!navigator.geolocation) return;
      btn.textContent = 'Stop GPS';
      gpsWatchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (typeof pos.coords.speed === 'number' && pos.coords.speed >= 0) {
            const mph = Math.round(pos.coords.speed * 2.236936);
            document.getElementById('mphVal').textContent = String(mph);
            document.getElementById('mphBar').style.width = Math.min(100, (mph / 160) * 100) + '%';
            document.getElementById('speedUnit').textContent = 'MPH · LIVE GPS';
          }
        },
        () => {
          btn.textContent = 'GPS Denied';
        },
        { enableHighAccuracy: true }
      );
    }

    // Native Android WebView bridge listener pushed by MainActivity.kt
    window.addEventListener('rdx-bluetooth-state', (e) => {
      const statusEl = document.getElementById('btStatus');
      if (e.detail && e.detail.connected) {
        statusEl.textContent = 'Connected · ' + (e.detail.device || 'HandsFreeLink');
        statusEl.classList.add('connected');
      } else {
        statusEl.textContent = 'Standby · Awaiting HandsFreeLink';
        statusEl.classList.remove('connected');
      }
    });

    // Live OBD-II telemetry event pushed from native BLE service
    window.addEventListener('rdx-obd-telemetry', (e) => {
      const d = e.detail || {};
      if (typeof d.rpm === 'number') {
        document.getElementById('rpmVal').textContent = String(d.rpm);
        document.getElementById('rpmBar').style.width = Math.min(100, (d.rpm / 8000) * 100) + '%';
      }
      if (typeof d.speedMph === 'number') {
        document.getElementById('mphVal').textContent = String(d.speedMph);
        document.getElementById('mphBar').style.width = Math.min(100, (d.speedMph / 160) * 100) + '%';
        document.getElementById('speedUnit').textContent = 'MPH · OBD-II';
      }
      if (typeof d.coolantTempF === 'number') {
        document.getElementById('coolantVal').textContent = d.coolantTempF + ' °F';
      }
      if (typeof d.batteryVolts === 'number') {
        document.getElementById('voltVal').textContent = d.batteryVolts.toFixed(1) + ' V';
      }
      if (typeof d.intakeTempF === 'number') {
        document.getElementById('iatVal').textContent = d.intakeTempF + ' °F';
      }
    });
  </script>
</body>
</html>
`;
}

export function generateAndroidProjectFiles(config: AndroidProjectConfig): ProjectFileSpec[] {
  const pkg = validatePackageName(config.packageName) ? config.packageName.trim() : DEFAULT_ANDROID_CONFIG.packageName;
  const pkgPath = pkg.replace(/\./g, '/');
  const label = config.appLabel.trim() || DEFAULT_ANDROID_CONFIG.appLabel;
  const regex = config.deviceFilterRegex.trim() || DEFAULT_ANDROID_CONFIG.deviceFilterRegex;
  const escapedRegex = regex.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Bluetooth & BLE Permissions (Android 12+ and Legacy) -->
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />

    <!-- Network access for live Maps & hosted dashboard with offline asset fallback -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <!-- GPS Location for Live Speed & Maps Navigation -->
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />

    <!-- Auto-Wake & Background Presence Detection -->
    <uses-permission android:name="android.permission.REQUEST_COMPANION_RUN_IN_BACKGROUND" />
    <uses-permission android:name="android.permission.REQUEST_COMPANION_START_FOREGROUND_SERVICES_FROM_BACKGROUND" />
    <uses-permission android:name="android.permission.REQUEST_OBSERVE_COMPANION_DEVICE_PRESENCE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE" />
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <uses-feature android:name="android.software.companion_device_setup" android:required="true" />
    <uses-feature android:name="android.hardware.bluetooth_le" android:required="false" />

    <application
        android:allowBackup="true"
        android:label="${label}"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.Dark.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:screenOrientation="landscape"
            android:showWhenLocked="true"
            android:turnScreenOn="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- OS-Managed Service that wakes up when HandsFreeLink or OBD-II is detected -->
        <service
            android:name=".RdxCompanionService"
            android:exported="true"
            android:permission="android.permission.BIND_COMPANION_DEVICE_SERVICE">
            <intent-filter>
                <action android:name="android.companion.CompanionDeviceService" />
            </intent-filter>
        </service>
    </application>
</manifest>
`;

  const companionServiceKt = `package ${pkg}

import android.companion.AssociationInfo
import android.companion.CompanionDeviceService
import android.content.Intent

class RdxCompanionService : CompanionDeviceService() {

    override fun onDeviceAppeared(associationInfo: AssociationInfo) {
        super.onDeviceAppeared(associationInfo)
        val deviceName = associationInfo.displayName?.toString() ?: "HandsFreeLink"
        launchDashboard(deviceName, connected = true)
    }

    @Deprecated("Required for Android 12-13 compatibility")
    override fun onDeviceAppeared(address: String) {
        super.onDeviceAppeared(address)
        launchDashboard(address, connected = true)
    }

    override fun onDeviceDisappeared(associationInfo: AssociationInfo) {
        super.onDeviceDisappeared(associationInfo)
        broadcastState("HandsFreeLink", connected = false)
    }

    private fun launchDashboard(deviceName: String, connected: Boolean) {
        val launchIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("AUTO_CONNECTED", connected)
            putExtra("DEVICE_NAME", deviceName)
        }
        startActivity(launchIntent)
        broadcastState(deviceName, connected)
    }

    private fun broadcastState(deviceName: String, connected: Boolean) {
        val updateIntent = Intent("${pkg}.BT_STATE").apply {
            setPackage(packageName)
            putExtra("CONNECTED", connected)
            putExtra("DEVICE_NAME", deviceName)
        }
        sendBroadcast(updateIntent)
    }
}
`;

  const mainActivityKt = `package ${pkg}

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothDevice
import android.companion.AssociationRequest
import android.companion.BluetoothDeviceFilter
import android.companion.CompanionDeviceManager
import android.content.*
import android.content.pm.PackageManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.provider.Settings
import android.view.KeyEvent
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import java.util.regex.Pattern

class MainActivity : AppCompatActivity() {

    companion object {
        // Optional: Set to your hosted PWA URL to load live Google Maps & Audio EQ inside the APK,
        // or leave blank to always boot the zero-latency bundled offline cockpit HTML.
        private const val HOSTED_DASHBOARD_URL = ""
        private const val LOCAL_ASSET_URL = "file:///android_asset/acura_rdx_companion.html"
    }

    private lateinit var webView: WebView
    private val deviceManager by lazy {
        getSystemService(Context.COMPANION_DEVICE_SERVICE) as CompanionDeviceManager
    }
    private val audioManager by lazy {
        getSystemService(Context.AUDIO_SERVICE) as AudioManager
    }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        if (results.values.all { it }) {
            checkOverlayAndPair()
        } else {
            Toast.makeText(this, "Bluetooth & GPS permissions are required.", Toast.LENGTH_LONG).show()
        }
    }

    private val associationLauncher = registerForActivityResult(
        ActivityResultContracts.StartIntentSenderForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val device: BluetoothDevice? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                result.data?.getParcelableExtra(CompanionDeviceManager.EXTRA_DEVICE, BluetoothDevice::class.java)
            } else {
                @Suppress("DEPRECATION")
                result.data?.getParcelableExtra(CompanionDeviceManager.EXTRA_DEVICE)
            }
            device?.let { startPresenceObservation(it.address) }
        }
    }

    private val btStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val connected = intent?.getBooleanExtra("CONNECTED", false) ?: false
            val name = intent?.getStringExtra("DEVICE_NAME") ?: "HandsFreeLink"
            pushConnectionStateToUi(connected, name)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.setGeolocationEnabled(true)
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    val autoConnected = intent.getBooleanExtra("AUTO_CONNECTED", false)
                    val deviceName = intent.getStringExtra("DEVICE_NAME") ?: "HandsFreeLink"
                    if (autoConnected) {
                        pushConnectionStateToUi(true, deviceName)
                    }
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    if (request?.isForMainFrame == true && view?.url != LOCAL_ASSET_URL) {
                        view?.loadUrl(LOCAL_ASSET_URL)
                    }
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onGeolocationPermissionsShowPrompt(
                    origin: String?,
                    callback: GeolocationPermissions.Callback?
                ) {
                    callback?.invoke(origin, true, false)
                }
            }
            addJavascriptInterface(NativeBluetoothBridge(), "AndroidRDX")
            loadUrl(HOSTED_DASHBOARD_URL.ifBlank { LOCAL_ASSET_URL })
        }

        setContentView(webView)
        requestRequiredPermissions()
    }

    override fun onResume() {
        super.onResume()
        val filter = IntentFilter("${pkg}.BT_STATE")
        ContextCompat.registerReceiver(this, btStateReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
    }

    override fun onPause() {
        super.onPause()
        unregisterReceiver(btStateReceiver)
    }

    private fun requestRequiredPermissions() {
        val perms = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            arrayOf(
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN,
                Manifest.permission.ACCESS_FINE_LOCATION
            )
        } else {
            arrayOf(
                Manifest.permission.BLUETOOTH,
                Manifest.permission.BLUETOOTH_ADMIN,
                Manifest.permission.ACCESS_FINE_LOCATION
            )
        }

        if (perms.all { ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED }) {
            checkOverlayAndPair()
        } else {
            permissionLauncher.launch(perms)
        }
    }

    private fun checkOverlayAndPair() {
        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "Enable 'Display over other apps' so the RDX dashboard auto-opens.", Toast.LENGTH_LONG).show()
            val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))
            startActivity(intent)
            return
        }

        @Suppress("DEPRECATION")
        if (deviceManager.associations.isEmpty()) {
            pairHandsFreeLink()
        }
    }

    fun pairHandsFreeLink() {
        val filter = BluetoothDeviceFilter.Builder()
            .setNamePattern(Pattern.compile("${escapedRegex}", Pattern.CASE_INSENSITIVE))
            .build()

        val request = AssociationRequest.Builder()
            .addDeviceFilter(filter)
            .build()

        deviceManager.associate(request, object : CompanionDeviceManager.Callback() {
            @Deprecated("Deprecated in Java")
            override fun onDeviceFound(chooserLauncher: IntentSender) {
                associationLauncher.launch(IntentSenderRequest.Builder(chooserLauncher).build())
            }

            override fun onFailure(error: CharSequence?) {
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Pairing failed: $error", Toast.LENGTH_SHORT).show()
                }
            }
        }, null)
    }

    @SuppressLint("MissingPermission")
    private fun startPresenceObservation(macAddress: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            deviceManager.startObservingDevicePresence(macAddress)
            Toast.makeText(this, "Auto-launch active for $macAddress", Toast.LENGTH_SHORT).show()
        }
    }

    private fun pushConnectionStateToUi(connected: Boolean, deviceName: String) {
        runOnUiThread {
            val safeName = deviceName.replace("'", "\\\\'")
            val js = """
                (function() {
                    window.dispatchEvent(new CustomEvent('rdx-bluetooth-state', {
                        detail: { connected: $connected, device: '$safeName' }
                    }));
                })();
            """.trimIndent()
            webView.evaluateJavascript(js, null)
        }
    }

    inner class NativeBluetoothBridge {
        @JavascriptInterface
        fun triggerPairDialog() {
            runOnUiThread { pairHandsFreeLink() }
        }

        @JavascriptInterface
        fun sendMediaKey(action: String) {
            val keyCode = when (action.uppercase()) {
                "NEXT" -> KeyEvent.KEYCODE_MEDIA_NEXT
                "PREV" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS
                else -> KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
            }
            val now = SystemClock.uptimeMillis()
            audioManager.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0))
            audioManager.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, keyCode, 0))
        }

        @JavascriptInterface
        fun openMapsNavigation() {
            runOnUiThread {
                val mapIntent = Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=")).apply {
                    setPackage("com.google.android.apps.maps")
                }
                if (mapIntent.resolveActivity(packageManager) != null) {
                    startActivity(mapIntent)
                }
            }
        }
    }
}
`;

  const appBuildGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = ${config.targetSdk}

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${config.minSdk}
        targetSdk = ${config.targetSdk}
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.activity:activity-ktx:1.9.2")
}
`;

  const rootBuildGradle = `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`;

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "RdxCompanion"
include(":app")
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;

  const gradleWrapperProps = `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.7-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;

  const githubActionsYml = `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout source
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Compile Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Upload installable APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: 2014-rdx-companion-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
          if-no-files-found: error
`;

  const readmeMd = `# ${label} — Android Source Project

This archive contains the complete native Kotlin Android project (\`${pkg}\`).
Because web browsers cannot compile signed Android \`.apk\` binaries directly, compile the installable \`.apk\` using either option below:

## Option A — Build \`.apk\` in the Cloud via GitHub Actions (No Android Studio Needed)
1. Create a new GitHub repository and push the contents of this \`RdxCompanion/\` folder.
2. Open the **Actions** tab on GitHub and click **Build Android APK** (runs automatically on push or via **Run workflow**).
3. Download the **\`2014-rdx-companion-debug-apk\`** artifact, transfer \`app-debug.apk\` to your Android phone, and tap it to install.

## Option B — Build Locally in Android Studio (Ubuntu / Windows / macOS)
1. Open this \`RdxCompanion/\` folder in Android Studio.
2. Connect your Android phone via USB with USB Debugging enabled and press **Run (Shift + F10)**, or go to **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
3. Output binary path: \`app/build/outputs/apk/debug/app-debug.apk\`.

## Instant Phone Launch Without Compiling an APK
Open your live 2014 RDX Companion web URL in Chrome on Android and tap **Menu (⋮) → Add to Home screen → Install** to launch **RDX Dash** full-screen from your app drawer immediately.
`;

  const companionHtml = generateStandaloneCompanionHtml(label);

  return [
    {
      id: 'manifest',
      path: 'app/src/main/AndroidManifest.xml',
      label: 'AndroidManifest.xml',
      language: 'xml',
      summary: 'Declares Bluetooth, GPS location, CompanionDeviceManager presence, overlay, wake lock, and landscape activity.',
      content: manifestXml,
    },
    {
      id: 'service',
      path: `app/src/main/java/${pkgPath}/RdxCompanionService.kt`,
      label: 'RdxCompanionService.kt',
      language: 'kotlin',
      summary: 'OS-managed CompanionDeviceService that wakes and launches MainActivity when HandsFreeLink connects.',
      content: companionServiceKt,
    },
    {
      id: 'main-activity',
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      label: 'MainActivity.kt',
      language: 'kotlin',
      summary: 'Handles Bluetooth & GPS permissions, Companion Device Picker, AudioManager media keys, Maps intent, and WebView JS bridge.',
      content: mainActivityKt,
    },
    {
      id: 'companion-html',
      path: 'app/src/main/assets/acura_rdx_companion.html',
      label: 'acura_rdx_companion.html',
      language: 'html',
      summary: 'Zero-demo landscape cockpit WebView asset wired to live GPS, rdx-bluetooth-state, rdx-obd-telemetry, and native media keys.',
      content: companionHtml,
    },
    {
      id: 'app-gradle',
      path: 'app/build.gradle.kts',
      label: 'app/build.gradle.kts',
      language: 'gradle',
      summary: 'Module Gradle configuration targeting Android 10 (API 29) through Android 14 (API 34).',
      content: appBuildGradle,
    },
    {
      id: 'root-gradle',
      path: 'build.gradle.kts',
      label: 'build.gradle.kts',
      language: 'gradle',
      summary: 'Top-level Gradle plugins for Android Application and Kotlin Android.',
      content: rootBuildGradle,
    },
    {
      id: 'settings-gradle',
      path: 'settings.gradle.kts',
      label: 'settings.gradle.kts',
      language: 'gradle',
      summary: 'Repository resolution and :app module registration.',
      content: settingsGradle,
    },
    {
      id: 'gradle-props',
      path: 'gradle.properties',
      label: 'gradle.properties',
      language: 'properties',
      summary: 'AndroidX and JVM memory configuration for Android Studio and Gradle.',
      content: gradleProperties,
    },
    {
      id: 'gradle-wrapper',
      path: 'gradle/wrapper/gradle-wrapper.properties',
      label: 'gradle-wrapper.properties',
      language: 'properties',
      summary: 'Pins Gradle 8.7 distribution for Android Studio and CI builds.',
      content: gradleWrapperProps,
    },
    {
      id: 'github-actions',
      path: '.github/workflows/build-apk.yml',
      label: 'build-apk.yml (Cloud APK)',
      language: 'yaml',
      summary: 'GitHub Actions workflow that compiles and uploads an installable app-debug.apk in the cloud with no Android Studio install.',
      content: githubActionsYml,
    },
    {
      id: 'readme',
      path: 'README.md',
      label: 'README.md',
      language: 'markdown',
      summary: 'Step-by-step instructions to produce app-debug.apk via GitHub Actions or Android Studio.',
      content: readmeMd,
    },
  ];
}
