# Build APK Instructions

## Quick Build (Recommended)

Run the automated build script:
```batch
build-apk-complete.bat
```

## Manual Build Steps

If the script doesn't work, follow these steps:

### Step 1: Build Web Assets
```batch
npm run build
```

### Step 2: Sync with Capacitor
```batch
npx cap sync android
```

### Step 3: Build APK

**For Debug APK (Testing):**
```batch
cd android
gradlew clean
gradlew assembleDebug
```

**For Release APK (Production):**
```batch
cd android
gradlew clean
gradlew assembleRelease
```

## APK Locations

After building:
- **Debug APK**: `android\app\build\outputs\apk\debug\app-debug.apk`
- **Release APK**: `android\app\build\outputs\apk\release\app-release.apk`

## Requirements

Make sure you have:
- ✅ Node.js installed
- ✅ Java JDK 17 installed (set JAVA_HOME)
- ✅ Android SDK installed
- ✅ Gradle working properly

## Troubleshooting

If you get path errors:
1. Open Command Prompt or PowerShell
2. Navigate to your project folder manually
3. Run the commands from there

If Gradle fails:
- Check `android/local.properties` has correct SDK path
- Ensure JAVA_HOME points to JDK 17
- Try: `cd android && gradlew --version` to test Gradle
