Write-Host "========================================" -ForegroundColor Cyan
Write-Host "LinkShield APK Build Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Step 1: Building web assets..." -ForegroundColor Yellow
Write-Host "Running: npm run build" -ForegroundColor Gray
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "ERROR: Web build failed!" -ForegroundColor Red
    Write-Host "Please check the error messages above." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host ""
Write-Host "Web build completed successfully!" -ForegroundColor Green
Write-Host ""

Write-Host "Step 2: Syncing with Capacitor..." -ForegroundColor Yellow
Write-Host "Running: npx cap sync android" -ForegroundColor Gray
npx cap sync android
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "ERROR: Capacitor sync failed!" -ForegroundColor Red
    Write-Host "Please check the error messages above." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}
Write-Host ""
Write-Host "Capacitor sync completed successfully!" -ForegroundColor Green
Write-Host ""

Write-Host "Step 3: Building Android APK..." -ForegroundColor Yellow
Write-Host "Changing to android directory..." -ForegroundColor Gray
Set-Location android
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Could not change to android directory!" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "Running: .\gradlew clean" -ForegroundColor Gray
.\gradlew clean
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "ERROR: Gradle clean failed!" -ForegroundColor Red
    Set-Location ..
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "Running: .\gradlew assembleDebug" -ForegroundColor Gray
.\gradlew assembleDebug
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "ERROR: APK build failed!" -ForegroundColor Red
    Set-Location ..
    Read-Host "Press Enter to exit"
    exit 1
}
Set-Location ..

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "APK built successfully!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Your Debug APK is located at:" -ForegroundColor Cyan
Write-Host "android\app\build\outputs\apk\debug\app-debug.apk" -ForegroundColor White
Write-Host ""
Write-Host "To build a Release APK, run:" -ForegroundColor Yellow
Write-Host "  cd android" -ForegroundColor Gray
Write-Host "  .\gradlew assembleRelease" -ForegroundColor Gray
Write-Host ""
Read-Host "Press Enter to exit"
