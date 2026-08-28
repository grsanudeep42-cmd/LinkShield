# LinkShield Project Documentation

**Version:** 1.0.0
**Last Updated:** December 2025
**Author:** LinkShield Development Team

---

# 1. Project Overview

**LinkShield** is a cross-platform mobile application designed to protect users from phishing threats. It allows users to scan URLs (via text input or QR code) and analyzes them using a multi-layered security engine.

**Key capabilities:**
*   **Instant Analysis:** Heuristic checks for common phishing patterns.
*   **AI Intelligence:** powered by Google Gemini 1.5 Flash.
*   **Visual Inspection:** Headless browser rendering to detect login forms and brand impersonation.
*   **Native Integration:** Direct camera access for QR scanning and detailed deep-linking support on Android.

---

# 2. Technology Stack & Versions

This project is built on a modern web-native stack.

### 2.1 Core Frameworks
| Component | Technology | Version | Description |
| :--- | :--- | :--- | :--- |
| **Frontend** | React | `18.2.0` | UI Library (Functional Components, Hooks) |
| **Build Tool** | Vite | `6.2.0` | Fast bundler and dev server |
| **Language** | TypeScript | `5.8.2` | Static typing for reliability |
| **Styling** | Tailwind CSS | (via CDN) | Utility-first CSS framework |

### 2.2 Mobile Runtime (Capacitor)
| Plugin | Package | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Core** | `@capacitor/core` | `7.4.3` | Bridge between Web and Native |
| **Android** | `@capacitor/android`| `7.4.3` | Android Native Platform |
| **Camera** | `@capacitor-mlkit/barcode-scanning` | `7.5.0`* | Google MLKit wrapper for QR scanning |
| **Browser** | `@capacitor/browser` | `7.0.2` | In-app browser for safe links |
| **App** | `@capacitor/app` | `7.0.0` | App state and deep linking |

*> Note: The barcode scanner plugin is explicitly downgraded to v7 to match the core Capacitor version.*

### 2.3 Backend / Services
| Service | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **AI Model** | Google Gemini | `1.5 Flash` | Phishing intent analysis |
| **Scraping** | Puppeteer | `24.33.0` | Headless browser for content analysis |
| **Server** | Express.js | `4.21.2` | Proxy server for CORS & scraping |

### 2.4 Build Environment
*   **Node.js**: `v18+` (Required)
*   **Java JDK**: `17` (Strictly required for Gradle compatibility)
*   **Android Gradle Plugin**: `8.13.0`
*   **Kotlin (Android)**: `1.9.10`

---

# 3. Project Structure

### `src/` (Application Code)
*   **`components/`**: React UI components
    *   `QRScannerButton.tsx`: Handles native camera and portal rendering.
    *   `UrlInputForm.tsx`: Main input field.
    *   `ScanResultDisplay.tsx`: Shows safety score and reasons.
*   **`services/`**: logic layer
    *   `phishingDetector.ts`: Regex-based heuristic analysis.
    *   `geminiService.ts`: Integration with Google AI.
    *   `contentAnalysisService.ts`: Orchestrates fetching and content scoring.
    *   `riskScoringService.ts`: DNS and network checks.
*   **`hooks/`**: Custom React hooks (`useScanHistory`, `useAllowlist`).
*   **`App.tsx`**: Main entry point, routing, and deep link handlers.
*   **`index.css`**: Global styles, including the **transparency hack** for the camera.

### `android/` (Native Project)
*   **`app/src/main/AndroidManifest.xml`**: Permissions (`CAMERA`, `INTERNET`) and Intent Filters.
*   **`app/build.gradle`**: Module-level build config (Java 17 enforcement).
*   **`local.properties`**: SDK path configuration (Gitignored, auto-generated).

---

# 4. Features & Architecture

## 4.1 URL Analysis Pipeline
When a URL is scanned, it passes through three checks in parallel:
1.  **Heuristics**: Checks for IP addresses, excessive length, sensitive keywords (login, verify), and known patterns.
2.  **Network Risk**: Checks DNS records (is it a CNAME maze?) and HSTS preload status.
3.  **Content Analysis** (Web): Fetches the page via a local proxy (`server/cors-proxy.ts`), rendering it with Puppeteer to extract text, title, and images.
4.  **AI Analysis**: Sends the gathered data to Gemini to ask: "Is this a phishing site?"

**Scoring:**
A weighted score (0-100) is calculated.
*   `< 25`: **Safe** (Green)
*   `25 - 60`: **Suspicious** (Yellow)
*   `> 60`: **Unsafe/Phishing** (Red) - Auto-blocked.

## 4.2 QR Code Scanner (Native)
**Implementation Details:**
*   Uses **MLKit** for on-device barcode recognition.
*   **Transparency Mode**: The webview is made transparent (`body { background: transparent }`) when the scanner is active so the native camera layer (which sits *behind* the webview) becomes visible.
*   **Portal**: The scanner UI overlay is rendered into a specific DOM node (`#scanner-root`) to ensure it sits above everything else.

## 4.3 Deep Linking
*   The app registers a custom scheme/intent filter in `AndroidManifest.xml`.
*   Unsafe links intercepted by the OS can be shared directly to LinkShield.
*   `App.tsx` listens for `appUrlOpen` events to auto-scan incoming links.

---

# 5. Developer Guide: Pin-to-Pin Setup

Follow these exact steps to set up the environment from scratch.

### Step 1: Install Tools
1.  Install **Node.js 20 LTS**.
2.  Install **Android Studio Ladybug (or newer)**.
    *   During setup, install "Android SDK Command-line Tools".
3.  Install **Java 17 JDK**.
    *   Set `JAVA_HOME` environment variable to your JDK 17 folder (e.g., `C:\Program Files\Java\jdk-17`).

### Step 2: Clone & Install
```bash
git clone <repo-url>
cd linkshield
npm install
```

### Step 3: Configure Environment
Create `.env.local` in the root:
```env
VITE_GEMINI_API_KEY=AIzaSy...your_key_here
```

### Step 4: Run Development Server
```bash
npm run dev
# App runs at http://localhost:5173
```

### Step 5: Android Build (The Critical Part)
**Common Pitfall (Java Version):** This project requires Java 17. If you have Java 21 installed, you **must** ensure the Gradle build uses Java 17. We have forced `sourceCompatibility = JavaVersion.VERSION_17` in the build files, but your system `JAVA_HOME` should also match.

**Build Commands:**
1.  **Compile Web Assets**:
    ```bash
    npm run build
    ```
2.  **Sync Native Code**:
    ```bash
    npx cap sync android
    ```
3.  **Compile APK**:
    ```bash
    cd android
    ./gradlew assembleDebug
    ```
    *(If this fails, check `android/local.properties` to ensure `sdk.dir` is correct).*

**Location of APK:**
`android/app/build/outputs/apk/debug/app-debug.apk`

---

# 6. API Reference

### `analyzeUrlWithGemini(url: string)`
*   **Input**: Full URL string.
*   **Output**: JSON `{ isPhishing: boolean, reason: string }`.
*   **Cost**: Consumes 1 generic token per call.

### `handleScan(url: string)`
*   **Input**: URL.
*   **Behavior**: Orchestrates all services, updates React state, checks Allowlist.
*   **Side Effects**: Adds entry to `ScanHistory`.

### `QRScannerButton` (Component)
*   **Props**: `onScan: (url: string) => void`.
*   **Behavior**:
    1.  Checks Camera permission.
    2.  Sets `document.body` class to `barcode-scanner-active`.
    3.  Starts `BarcodeScanner.startScan()`.
    4.  On detection, stops scan, restores UI, and calls `onScan`.

---

# 7. Troubleshooting

| Issue | Cause | Fix |
| :--- | :--- | :--- |
| **Black Screen on Scan** | CSS opacity issue | Ensure `index.css` has `.barcode-scanner-active` rules and `App.tsx` lazy-loads the component. |
| **Gradle Error 'Invalid release: 21'** | Java Mismatch | Your Gradle daemon is running Java 21. Set `JAVA_HOME` to JDK 17 and kill java processes. |
| **"SDK location not found"** | Missing local.properties | Create `android/local.properties` with `sdk.dir=C:\\Path\\To\\Sdk`. |
| **Blank White Screen (App Launch)** | JS Crash | Check `adb logcat`. Often caused by importing a native plugin (like `BarcodeScanner`) directly in code designed for Web. Use `React.lazy`. |

---
*End of Documentation*
