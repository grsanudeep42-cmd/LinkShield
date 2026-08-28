package com.linkshield.app;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

import java.util.List;

public class MainActivity extends BridgeActivity {
    
    // JavaScript interface for synchronous communication
    private static volatile boolean qrScannerActive = false;
    
    // JavaScript interface class for synchronous communication
    private class LinkShieldJSInterface {
        @JavascriptInterface
        public void setQRScannerActive(boolean active) {
            MainActivity.qrScannerActive = active;
        }
        
        @JavascriptInterface
        public boolean isQRScannerActive() {
            return MainActivity.qrScannerActive;
        }

        @JavascriptInterface
        public boolean isDefaultBrowser() {
            return MainActivity.this.isDefaultBrowser(MainActivity.this);
        }

        @JavascriptInterface
        public void openDefaultBrowserSettings() {
            MainActivity.this.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.requestSetAsDefaultBrowser();
                }
            });
        }

        @JavascriptInterface
        public String validateSslCertificate(String hostname) {
            return SslCertificateValidator.validate(hostname);
        }
    }
    private static final int REQ_SET_DEFAULT_BROWSER = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        
        // Add JavaScript interface for synchronous QR scanner state checking
        // This allows native code to check QR scanner state synchronously
        WebView webView = bridge.getWebView();
        if (webView != null) {
            webView.addJavascriptInterface(new LinkShieldJSInterface(), "LinkShieldNative");
        }
        
        handleIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    @Override
    public void onBackPressed() {
        // CRITICAL FIX: Check QR scanner state synchronously BEFORE handling back button
        // This prevents the app from exiting when QR scanner is active
        
        // Check if QR scanner is active using the static variable (synchronous)
        boolean qrScannerActive = MainActivity.qrScannerActive;
        
        if (qrScannerActive) {
            // QR scanner is active - handle it via JavaScript and DON'T exit app
            WebView webView = bridge.getWebView();
            if (webView != null) {
                webView.evaluateJavascript(
                    "if (window.linkShieldApp && window.linkShieldApp.handleBackButton) { " +
                    "  window.linkShieldApp.handleBackButton(); " +
                    "}",
                    null
                );
            }
            // DO NOT call super.onBackPressed() - this prevents app exit
            return;
        }
        
        // QR scanner is NOT active - proceed with normal back button handling
        // Check WebView history first
        WebView webView = bridge.getWebView();
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        
        // No history and QR scanner not active - let Capacitor handle it (may exit app)
        super.onBackPressed();
    }

    private void handleIntent(Intent intent) {
        if (intent != null && Intent.ACTION_VIEW.equals(intent.getAction())) {
            Uri data = intent.getData();
            if (data != null) {
                String url = data.toString();
                // SECURITY FIX: Properly escape URL for JavaScript to prevent XSS/injection
                // Escape all special characters that could break out of string or execute code
                String escapedUrl = url.replace("\\", "\\\\")
                        .replace("'", "\\'")
                        .replace("\"", "\\\"")
                        .replace("\n", "\\n")
                        .replace("\r", "\\r")
                        .replace("\t", "\\t")
                        .replace("\b", "\\b")
                        .replace("\f", "\\f")
                        .replace("`", "\\`")  // Escape backticks to prevent template literal injection
                        .replace("</script>", "<\\/script>")  // Prevent script tag injection
                        .replace("</SCRIPT>", "<\\/SCRIPT>");

                // Pass the URL to the web app via a custom event instead of modifying location
                // Use single quotes and proper escaping to prevent injection
                String jsCode = "console.log('[LinkShield] Android intent received:', '" + escapedUrl + "');" +
                        "if (window.linkShieldApp && window.linkShieldApp.handleDeepLink) {" +
                        "  console.log('[LinkShield] Calling handleDeepLink');" +
                        "  window.linkShieldApp.handleDeepLink('" + escapedUrl + "');" +
                        "} else {" +
                        "  console.log('[LinkShield] Storing pending deep link');" +
                        "  sessionStorage.setItem('pendingDeepLink', '" + escapedUrl + "');" +
                        "}";
                bridge.getWebView().evaluateJavascript(jsCode, null);
            }
        }
    }

    private boolean isDefaultBrowser(Context context) {
        // API 29+ use RoleManager when available
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            android.app.role.RoleManager roleManager = context.getSystemService(android.app.role.RoleManager.class);
            if (roleManager != null && roleManager.isRoleAvailable(android.app.role.RoleManager.ROLE_BROWSER)) {
                return roleManager.isRoleHeld(android.app.role.RoleManager.ROLE_BROWSER);
            }
        }

        // Fallback: resolve default handler for http URLs and compare package names
        try {
            Intent viewIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("http://www.example.com"));
            viewIntent.addCategory(Intent.CATEGORY_BROWSABLE);
            PackageManager pm = context.getPackageManager();
            ResolveInfo ri = pm.resolveActivity(viewIntent, PackageManager.MATCH_DEFAULT_ONLY);
            if (ri != null && ri.activityInfo != null && ri.activityInfo.packageName != null) {
                return ri.activityInfo.packageName.equals(context.getPackageName());
            }
        } catch (Exception ignored) { }
        return false;
    }

    private void requestSetAsDefaultBrowser() {
        // Prefer RoleManager (Android 10+)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            android.app.role.RoleManager roleManager = getSystemService(android.app.role.RoleManager.class);
            if (roleManager != null && roleManager.isRoleAvailable(android.app.role.RoleManager.ROLE_BROWSER)) {
                Intent intent = roleManager.createRequestRoleIntent(android.app.role.RoleManager.ROLE_BROWSER);
                try {
                    startActivityForResult(intent, REQ_SET_DEFAULT_BROWSER);
                    return;
                } catch (ActivityNotFoundException ignored) { }
            }
        }

        // Fallback: open Default apps settings
        try {
            Intent settingsIntent = new Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS);
            settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(settingsIntent);
            return;
        } catch (ActivityNotFoundException ignored) { }

        // Last resort: open this app's settings page
        try {
            Intent appSettings = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", getPackageName(), null));
            appSettings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(appSettings);
        } catch (ActivityNotFoundException ignored) { }
    }

}
