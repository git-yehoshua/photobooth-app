# Development Setup

## 1) Required versions

- Node.js: 22.x (use `.nvmrc`)
- npm: 10+
- Java: 17 (required for Android tooling)
- Android Studio (SDK + platform tools)

## 2) Install dependencies

```bash
npm install
```

## 3) Android setup (Windows)

The error you saw:

- `Failed to resolve the Android SDK path...`
- `'adb' is not recognized...`

means the SDK path and `adb` are not available in your environment.

### Temporary fix for current PowerShell session

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path += ";$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator"
adb version
```

### Persistent fix

Set these user environment variables in Windows:

- `ANDROID_HOME` = `C:\Users\<you>\AppData\Local\Android\Sdk`
- `ANDROID_SDK_ROOT` = `C:\Users\<you>\AppData\Local\Android\Sdk`

Append to `Path`:

- `C:\Users\<you>\AppData\Local\Android\Sdk\platform-tools`
- `C:\Users\<you>\AppData\Local\Android\Sdk\emulator`

Then restart terminal/IDE.

## 4) Run the app

```bash
npm start
```

- For physical device with Expo Go: scan QR
- For emulator/device build with native modules: `npm run android`

Note for MVP thermal printing:
- `react-native-ble-manager` requires a development build.
- BLE printer scan/connect/test-print will not work in plain Expo Go.

## 5) Web support

Web dependencies are included (`react-dom`, `react-native-web`), so Metro no longer warns when web platform is initialized.

## 6) Native sync

If you change native-facing values in `app.json` (permissions/plugins/icon/splash), sync native Android project:

```bash
npm run prebuild:android
```
