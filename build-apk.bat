@echo off
echo Building LinkShield APK...

cd android
call gradlew clean
call gradlew assembleRelease

echo.
echo APK built successfully!
echo Location: android\app\build\outputs\apk\release\app-release.apk
echo.
pause
