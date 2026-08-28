<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# LinkShield - QR & Phishing Detection App

LinkShield is a mobile-first application designed to protect users from phishing URLs. It features heuristic analysis, AI-powered threat detection (Gemini), and a native QR Code scanner.

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed on your system:

1.  **Node.js** (v18 or higher)
2.  **Java Development Kit (JDK) 17** (Required for Android Build)
    *   *Note: This project is configured for Java 17. Using Java 21 may cause build errors.*
3.  **Android Studio** (for Android SDK and platform-tools)

---

### 💻 Run Locally (Web)

To run the application in your browser for development:

1.  **Install Dependencies:**
    ```bash
    npm install
    ```

2.  **Set up Environment Variables:**
    *   Create a `.env.local` file in the root.
    *   Add your Gemini API key: `VITE_GEMINI_API_KEY=your_api_key_here`

3.  **Start the Development Server:**
    ```bash
    npm run dev
    ```
    *   Access the app at `http://localhost:5173`

---

### 📱 Build Android APK

To build the native Android application (APK) for testing on a device:

#### 1. Build Web Assets
Compile the React application into static assets:
```bash
npm run build
```

#### 2. Sync with Capacitor
Copy the web assets to the Android native project:
```bash
npx cap sync android
```

#### 3. Build the APK
You can build the APK using the command line or Android Studio.

**Option A: Command Line (Fastest)**
Run the following command from the project root:
```bash
cd android && ./gradlew assembleDebug
```
*   **Success Output**: `BUILD SUCCESSFUL`
*   **APK Location**: `android/app/build/outputs/apk/debug/app-debug.apk`

**Option B: Android Studio**
1.  Open the `android` folder in Android Studio:
    ```bash
    npx cap open android
    ```
2.  Wait for Gradle sync to complete.
3.  Go to **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

---

### 🛠️ Troubleshooting

**Issue: "Invalid source release: 21" or Build Failed**
*   **Cause**: This usually happens if your system or Gradle is trying to use Java 21, but the project files are set to Java 17 (or vice versa).
*   **Fix**: Ensure your `JAVA_HOME` environment variable points to a JDK 17 installation.

**Issue: Camera not visible during QR Scan**
*   **Fix**: The app uses a transparency hack to show the native camera behind the webview. If the screen is black, ensure you have granted Camera permissions in Android Settings.

**Issue: "SDK location not found"**
*   **Fix**: Create or update `android/local.properties` with the path to your Android SDK:
    ```properties
    sdk.dir=C\:\\Users\\YOUR_USERNAME\\AppData\\Local\\Android\\Sdk
    ```
