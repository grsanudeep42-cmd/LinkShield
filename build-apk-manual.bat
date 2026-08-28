@echo off
echo ========================================
echo LinkShield APK Build - Manual Steps
echo ========================================
echo.

echo Step 1: Building web assets...
echo Running: npm run build
call npm run build
if errorlevel 1 (
    echo.
    echo ERROR: Web build failed!
    echo Please check the error messages above.
    pause
    exit /b 1
)
echo.
echo Web build completed successfully!
echo.

echo Step 2: Syncing with Capacitor...
echo Running: npx cap sync android
call npx cap sync android
if errorlevel 1 (
    echo.
    echo ERROR: Capacitor sync failed!
    echo Please check the error messages above.
    pause
    exit /b 1
)
echo.
echo Capacitor sync completed successfully!
echo.

echo Step 3: Building Android APK...
echo Changing to android directory...
cd android
if errorlevel 1 (
    echo ERROR: Could not change to android directory!
    pause
    exit /b 1
)

echo Running: .\gradlew clean
call .\gradlew clean
if errorlevel 1 (
    echo.
    echo ERROR: Gradle clean failed!
    cd ..
    pause
    exit /b 1
)

echo Running: .\gradlew assembleDebug
call .\gradlew assembleDebug
if errorlevel 1 (
    echo.
    echo ERROR: APK build failed!
    cd ..
    pause
    exit /b 1
)
cd ..

echo.
echo ========================================
echo APK built successfully!
echo ========================================
echo.
echo Your Debug APK is located at:
echo android\app\build\outputs\apk\debug\app-debug.apk
echo.
echo To build a Release APK, run:
echo   cd android
echo   gradlew assembleRelease
echo.
pause
