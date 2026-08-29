import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { Header } from './components/Header';
import { UrlInputForm } from './components/UrlInputForm';
import { ScanResultDisplay } from './components/EnhancedScanResultDisplay';
import { HistoryView } from './components/HistoryView';
import { LoadingSpinner } from './components/LoadingSpinner';
import { analyzeUrlHeuristically, checkTrustedDomain } from './services/phishingDetector';
import { getRiskScoreForHostname } from './services/riskScoringService';
import { copyUrlToClipboard, getReportingUrlOptions } from './services/reportingService';
import { analyzeWebsiteContent, checkRateLimit } from './services/contentAnalysisService';
import { useScanHistory } from './hooks/useScanHistory';
import { useAllowlist } from './hooks/useAllowlist';
import { validateCertificate } from './services/sslValidationService';
import { ScanResultItem, ScanStatus, View } from './types';
import { AllowlistView } from './components/AllowlistView';
import { GamesView } from './components/GamesView';
import { SettingsView } from './components/SettingsView';
import { AllowlistRedirectMessage } from './components/AllowlistRedirectMessage';
import { ToastManager } from './components/Toast';
import { useToasts } from './hooks/useToasts';
import { ScanChoiceDialog } from './components/ScanChoiceDialog';
import { HeroScreen } from './components/HeroScreen';
import { RecentScans } from './components/RecentScans';
import { ScanningView } from './components/ScanningView';
import { StrictUrlAnalyzer, UrIResultStatus } from './services/strictUrlAnalyzer';
import { BottomNav } from './components/BottomNav';
import { DefaultBrowserPrompt } from './components/DefaultBrowserPrompt';
import { getProxyBaseUrl } from './services/proxyConfig';

const POPULAR_TARGET_BRANDS = [
  'paypal',
  'google',
  'amazon',
  'facebook',
  'instagram',
  'bankofindia',
  'sbi'
];

const SHORTENER_DOMAINS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'buff.ly', 'is.gd',
  'cutt.ly', 'rb.gy', 'rebrand.ly', 't.ly', 's.id', 'shorturl.at'
]);

const isShortenerHostname = (hostname: string): boolean => {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  return SHORTENER_DOMAINS.has(host);
};

const fetchWithTimeout = async (url: string, init: RequestInit = {}, timeoutMs = 6000): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
};

interface RedirectHop {
  url: string;
  status: number;
  safe: boolean;
}

const expandShortUrl = async (
  shortUrl: string,
  maxHops = 5
): Promise<{ success: boolean; finalUrl: string | null; hops: number; reason?: string }> => {
  // Route expansion through the server-side proxy so node-fetch follows redirects
  // with a real Chrome User-Agent, bypassing TinyURL/bit.ly bot-detection that
  // blocks browser-native fetch() calls.
  console.log('[EXPAND] called with:', shortUrl);
  try {
    const proxyBase = getProxyBaseUrl();
    const res = await fetch(
      `${proxyBase}/proxy?url=${encodeURIComponent(shortUrl)}&expandOnly=true`,
      { signal: AbortSignal.timeout(15000) }
    );
    if (!res.ok) {
      return { success: false, finalUrl: shortUrl, hops: 0, reason: 'proxy_error' };
    }
    const data = await res.json() as { finalUrl?: string | null; error?: string; hopCount?: number };
    console.log('[EXPAND] result from proxy:', data);
    if (data.finalUrl && data.finalUrl !== shortUrl) {
      return { success: true, finalUrl: data.finalUrl, hops: data.hopCount ?? 1 };
    }
    return { success: false, finalUrl: shortUrl, hops: 0, reason: data.error ?? 'no_redirect' };
  } catch {
    return { success: false, finalUrl: shortUrl, hops: 0, reason: 'fetch_failed' };
  }
};

// Tracks the full redirect chain for any URL — runs for every scan, not just shorteners.
const getRedirectChain = async (
  url: string
): Promise<{ chain: RedirectHop[]; hopCount: number; finalUrl: string | null }> => {
  try {
    const proxyBase = getProxyBaseUrl();
    const res = await fetch(
      `${proxyBase}/proxy?url=${encodeURIComponent(url)}&expandOnly=true`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (!res.ok) return { chain: [], hopCount: 0, finalUrl: null };
    const data = await res.json() as {
      finalUrl?: string | null;
      chain?: RedirectHop[];
      hopCount?: number;
    };
    return {
      chain: data.chain || [],
      hopCount: data.hopCount ?? 0,
      finalUrl: data.finalUrl ?? null,
    };
  } catch {
    return { chain: [], hopCount: 0, finalUrl: null };
  }
};

const normalizeLeet = (value: string): string => {
  const map: Record<string, string> = {
    '0': 'o',
    '1': 'l',
    '3': 'e',
    '4': 'a',
    '5': 's',
    '6': 'g',
    '7': 't',
    '8': 'b',
    '9': 'g',
    '@': 'a',
    '$': 's'
  };
  return value.replace(/[013456789@$]/g, (ch) => map[ch] || ch);
};

const levenshteinDistance = (a: string, b: string): number => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[a.length][b.length];
};

const levenshteinSimilarity = (a: string, b: string): number => {
  const left = (a || '').toLowerCase();
  const right = (b || '').toLowerCase();
  if (!left && !right) return 1;
  const maxLen = Math.max(left.length, right.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(left, right) / maxLen;
};

const getDomainCandidates = (hostname: string): string[] => {
  const lower = hostname.toLowerCase().replace(/^www\./, '');
  const parts = lower.split('.');
  const secondLevel = parts.length >= 2 ? parts[parts.length - 2] : lower;
  const tokens = secondLevel.split(/[^a-z0-9]+/).filter(Boolean);
  const normalizedTokens = tokens.map((t) => normalizeLeet(t));
  const collapsed = secondLevel.replace(/[^a-z0-9]/g, '');
  const collapsedNormalized = normalizeLeet(collapsed);
  return Array.from(new Set([secondLevel, ...tokens, ...normalizedTokens, collapsed, collapsedNormalized].filter(Boolean)));
};

const hasInitialUrlToScan = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const pendingDeepLink = sessionStorage.getItem('pendingDeepLink');
    if (pendingDeepLink) return true;
  } catch (e) { }

  const searchParams = new URLSearchParams(window.location.search);
  let hashParams = new URLSearchParams();
  if (window.location.hash) {
    const rawHash = window.location.hash.replace(/^#\/?/, '');
    const queryPart = rawHash.includes('?') ? rawHash.split('?').slice(1).join('?') : rawHash;
    hashParams = new URLSearchParams(queryPart);
  }

  const candidateKeys = ['url', 'u', 'link', 'target', 'q', 'redirect', 'r', 'dest', 'destination', 'continue', 'next', 'to', 'href', 'go', 'forward', 'from', 'returnTo', 'return_url'];
  for (const key of candidateKeys) {
    if (searchParams.get(key) || hashParams.get(key)) return true;
  }

  const blobs = [window.location.search, window.location.hash, window.location.pathname];
  for (const blob of blobs) {
    if (!blob) continue;
    if (/https?:%2F%2F[^&#\s]+/i.test(blob) || /https?:\/\/[^&#\s]+/i.test(blob)) return true;
  }
  return false;
};

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>(View.SCANNER);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [latestScanResult, setLatestScanResult] = useState<ScanResultItem | null>(null);
  const [showHero, setShowHero] = useState<boolean>(!hasInitialUrlToScan());
  const [isAutoScan, setIsAutoScan] = useState<boolean>(false);
  const [isQRScannerActive, setIsQRScannerActive] = useState<boolean>(false);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);

  // Progress tracking for the new Scanning Interface
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [activeStep, setActiveStep] = useState<number>(1);
  const [currentTechnique, setCurrentTechnique] = useState<string>('Initializing');
  const [scanFormResetToken, setScanFormResetToken] = useState<number>(0);
  const [showDefaultBrowserPrompt, setShowDefaultBrowserPrompt] = useState<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const { history, addScanToHistory, clearHistory } = useScanHistory();
  const { allowlist, addUrlToAllowlist, removeUrlFromAllowlist, clearAllowlist, isLoaded: allowlistLoaded, checkAllowlistDirectly } = useAllowlist();
  const { toasts, removeToast, showInfo, showSuccess } = useToasts();
  const lastScannedUrlRef = useRef<string | null>(null);
  const userProceededRef = useRef<boolean>(false);
  const qrScannerStopRef = useRef<(() => Promise<void>) | null>(null);

  // Open a URL in the external/system browser on native or in the same tab on web.
  const openExternally = useCallback(async (url: string) => {
    // Set flag to prevent re-scanning when user manually clicks proceed
    userProceededRef.current = true;

    try {
      if (Capacitor.isNativePlatform()) {
        const urlToOpen = url.startsWith('http') ? url : `https://${url}`;
        await Browser.open({ url: urlToOpen });
        return;
      }
    } catch (e) {
      console.warn('openExternally failed:', e);
    }
    
    // Fallback for web platform or if native calls failed.
    window.open(url, '_blank');
  }, []);

  // Handle reporting suspicious URLs via Google Safe Browsing
  const handleReport = useCallback(async (url: string, _reason: string) => {
    console.log('[LinkShield] Starting report process for URL:', url);

    const clipboardSuccess = await copyUrlToClipboard(url);
    const reportingUrl = getReportingUrlOptions()[0];
    let openSuccess = false;

    try {
      if (Capacitor.isNativePlatform()) {
        await Browser.open({ url: reportingUrl });
      } else {
        window.open(reportingUrl, '_blank');
      }
      openSuccess = true;
      console.log('[LinkShield] Opened Google Safe Browsing report page:', reportingUrl);
    } catch (error) {
      console.warn('[LinkShield] Failed to open Google Safe Browsing report page:', error);
    }

    if (openSuccess && clipboardSuccess) {
      showInfo('Report Page Opened', 'Google Safe Browsing opened. URL copied to clipboard — paste it into the form.', 6000);
    } else if (openSuccess) {
      showInfo(
        'Report Page Opened',
        'Google Safe Browsing opened. Please enter the suspicious URL in the form.',
        5000
      );
    } else if (clipboardSuccess) {
      showInfo(
        'URL Copied',
        'Could not open the report page automatically. URL copied — visit safebrowsing.google.com/safebrowsing/report_phish/ and paste it.',
        8000
      );
    } else {
      showInfo(
        'Manual Report Needed',
        'Please visit safebrowsing.google.com/safebrowsing/report_phish/ to report this URL: ' + url.substring(0, 40) + (url.length > 40 ? '...' : ''),
        10000
      );
    }

    console.log('[LinkShield] Report process completed. Success:', openSuccess);
  }, [showInfo]);

  // Handle blocking suspicious URLs
  const handleBlock = useCallback((url: string) => {
    showSuccess(
      'Link Blocked',
      'The suspicious link has been blocked for your safety. Access has been denied.',
      4000
    );
    console.log('[LinkShield] User successfully blocked suspicious URL:', url);
  }, [showSuccess]);

  // Normalize URL for allowlist comparison (removes trailing slashes, normalizes protocol)
  const normalizeUrlForAllowlist = useCallback((url: string): string => {
    try {
      const urlObj = new URL(url);
      // Normalize: remove trailing slash from pathname, use https by default
      let normalizedPath = urlObj.pathname.replace(/\/+$/, '') || '/';
      // Remove trailing slash only if it's not the root path
      if (normalizedPath !== '/' && normalizedPath.endsWith('/')) {
        normalizedPath = normalizedPath.slice(0, -1);
      }
      // Always use https for comparison (http and https are treated the same)
      const normalized = `https://${urlObj.hostname}${normalizedPath}${urlObj.search}${urlObj.hash}`;
      return normalized.toLowerCase();
    } catch {
      // If URL parsing fails, return normalized lowercase version
      return url.toLowerCase().replace(/\/+$/, '');
    }
  }, []);

  // Extract a likely URL from any arbitrary string (e.g., intent or deep link URL)
  const extractUrlFromString = useCallback((input: string): string | null => {
    if (!input) return null;
    console.debug('[LinkShield] Extracting URL from input:', input);

    try {
      const u = new URL(input);
      // If the deep link itself is the final target (http/https), use it directly
      if (/^https?:$/i.test(u.protocol)) {
        console.debug('[LinkShield] Direct URL found:', u.toString());
        return u.toString();
      }
      // Otherwise try to find a target in its query/hash
      const searchParams = new URLSearchParams(u.search);
      const hashParams = new URLSearchParams(u.hash.replace(/^#\/?/, ''));
      const keys = ['url', 'u', 'link', 'target', 'q', 'redirect', 'r', 'dest', 'destination', 'continue', 'next', 'to', 'href', 'go', 'forward', 'from', 'returnTo', 'return_url'];
      for (const k of keys) {
        const v = searchParams.get(k) || hashParams.get(k);
        if (v) {
          console.debug('[LinkShield] Found URL parameter:', k, '=', v);
          try {
            let formatted = decodeURIComponent(v.trim());
            if (!/^https?:\/\//i.test(formatted)) formatted = `https://${formatted}`;
            console.debug('[LinkShield] Formatted URL:', formatted);
            return formatted;
          } catch {
            let formatted = v.trim();
            if (!/^https?:\/\//i.test(formatted)) formatted = `https://${formatted}`;
            console.debug('[LinkShield] Formatted URL (fallback):', formatted);
            return formatted;
          }
        }
      }
    } catch (e) {
      console.debug('[LinkShield] URL parsing failed, trying regex fallback:', e);
    }

    // Regex fallback - look for URLs in the string
    const match = input.match(/https?:%2F%2F[^&#\s]+/i) || input.match(/https?:\/\/[^&#\s]+/i);
    if (match && match[0]) {
      console.debug('[LinkShield] Regex match found:', match[0]);
      try {
        const decoded = decodeURIComponent(match[0]);
        const result = /^https?:\/\//i.test(decoded) ? decoded : null;
        console.debug('[LinkShield] Decoded URL:', result);
        return result;
      } catch {
        console.debug('[LinkShield] Using raw match:', match[0]);
        return match[0];
      }
    }

    console.debug('[LinkShield] No URL found in input');
    return null;
  }, []);

  // Attempts to extract a URL to scan from window.location.
  const getUrlToScanFromLocation = useCallback((): string | null => {
    try {
      console.debug('[LinkShield] Location at launch:', window.location.href);
    } catch { }

    // First check for pending deep link from Android
    try {
      const pendingDeepLink = sessionStorage.getItem('pendingDeepLink');
      if (pendingDeepLink) {
        console.debug('[LinkShield] Found pending deep link:', pendingDeepLink);
        sessionStorage.removeItem('pendingDeepLink');
        return pendingDeepLink;
      }
    } catch (e) {
      console.warn('[LinkShield] Failed to check pending deep link:', e);
    }

    const searchParams = new URLSearchParams(window.location.search);
    // Some redirectors may put params in the hash, e.g. #url=... or #/?url=...
    let hashParams = new URLSearchParams();
    if (window.location.hash) {
      const rawHash = window.location.hash.replace(/^#\/?/, ''); // remove leading # or #/
      // If hash contains `?`, parse the query part; otherwise attempt key=value
      const queryPart = rawHash.includes('?') ? rawHash.split('?').slice(1).join('?') : rawHash;
      hashParams = new URLSearchParams(queryPart);
    }

    const candidateKeys = [
      'url', 'u', 'link', 'target', 'q', 'redirect', 'r', 'dest', 'destination', 'continue', 'next', 'to', 'href', 'go', 'forward', 'from', 'returnTo', 'return_url'
    ];
    let value: string | null = null;

    for (const key of candidateKeys) {
      value = searchParams.get(key) || hashParams.get(key);
      if (value) break;
    }

    // Fallback 1: look for http(s) in the hash or query blob
    if (!value) {
      const blobs = [window.location.search, window.location.hash, window.location.pathname];
      for (const blob of blobs) {
        if (!blob) continue;
        const match = blob.match(/https?:%2F%2F[^&#\s]+/i) || blob.match(/https?:\/\/[^&#\s]+/i);
        if (match && match[0]) {
          value = match[0];
          break;
        }
      }
    }

    if (!value) return null;

    try {
      let formatted = decodeURIComponent(value.trim());
      if (!/^https?:\/\//i.test(formatted)) {
        formatted = `https://${formatted}`;
      }
      return formatted;
    } catch {
      // Fallback without decodeURIComponent if malformed encoding
      let formatted = value.trim();
      if (!/^https?:\/\//i.test(formatted)) {
        formatted = `https://${formatted}`;
      }
      return formatted;
    }
  }, []);

  // The core analysis logic (internal use)
  const performAnalysis = useCallback(async (url: string, forceAnalysis = false) => {
    setIsLoading(true);
    setError(null);
    setLatestScanResult(null);
    // Reset the proceed flag when starting a new scan
    userProceededRef.current = false;

    // Reset scan progress
    setScanProgress(0);
    setActiveStep(1);
    setCurrentTechnique('Initializing security engine...');

    // Setup cancellation support
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const { signal } = abortControllerRef.current;

    const updateProgress = (progress: number, step: number, technique: string) => {
      if (signal.aborted) return;
      setScanProgress(progress);
      setActiveStep(step);
      setCurrentTechnique(technique);
    };

    // 1. Fetch live configurations
    updateProgress(1, 1, 'Checking URL structure...');

    // Strict URL Pattern Analysis - Rule-by-rule reporting
    if (signal.aborted) return;
    updateProgress(2, 1, 'Validating protocol (http/https)...');

    if (signal.aborted) return;
    updateProgress(4, 1, 'Detecting @ symbol abuse...');

    if (signal.aborted) return;
    updateProgress(6, 1, 'Checking for raw IP addresses...');

    if (signal.aborted) return;
    updateProgress(8, 1, 'Analyzing subdomain patterns...');

    if (signal.aborted) return;
    updateProgress(10, 1, 'Checking for homograph attacks...');

    if (signal.aborted) return;
    updateProgress(12, 1, 'Evaluating URL length...');

    if (signal.aborted) return;
    updateProgress(14, 1, 'Detecting special character abuse...');

    if (signal.aborted) return;
    updateProgress(16, 1, 'Scanning risky TLDs (.xyz, .tk)...');

    if (signal.aborted) return;
    updateProgress(18, 1, 'Checking redirection parameters...');

    if (signal.aborted) return;
    updateProgress(20, 1, 'Finalizing structural analysis...');

    const strictResult = StrictUrlAnalyzer.analyze(url);
    if (strictResult.status !== UrIResultStatus.SAFE) {
      console.warn('[LinkShield] ! STRICT ANALYSIS TRIGGERED:', strictResult.triggerRule);

      // If it's DANGEROUS or it's a high-priority risk, we can stop here or force a score
      if (strictResult.isHighRisk || strictResult.status === UrIResultStatus.DANGEROUS) {
        const result: ScanResultItem = {
          id: Date.now().toString(),
          url: url,
          status: ScanStatus.ERROR,
          riskCategory: 'DANGEROUS',
          reason: `🚫 STRICT BLOCK: ${strictResult.triggerRule} detected. ${strictResult.reason}`,
          timestamp: new Date().toISOString(),
        };

        setLatestScanResult(result);
        addScanToHistory(result);
        setIsLoading(false);
        updateProgress(100, 4, 'Analysis Blocked - Threat Detected');
        return;
      }
    }

    const getSetting = (key: string, defaultValue: any) => {
      try {
        const saved = localStorage.getItem(`linkshield_setting_${key}`);
        return saved !== null ? JSON.parse(saved) : defaultValue;
      } catch { return defaultValue; }
    };

    const settings = {
      realtimeProtection: getSetting('realtimeProtection', true),
      sensitivity: getSetting('sensitivity', 'Medium'),
      heuristic: getSetting('heuristic', true),
      saveHistory: getSetting('saveHistory', true)
    };

    if (signal.aborted) return;
    updateProgress(10, 1, 'Evaluating real-time protection...');

    // 2. Real-time Protection Check
    if (!settings.realtimeProtection && !forceAnalysis) {
      if (isAutoScan) {
        console.log('[LinkShield] Real-time protection disabled. Auto-redirecting.');
        openExternally(url);
      } else {
        const result: ScanResultItem = {
          id: Date.now().toString(),
          url,
          status: ScanStatus.SAFE,
          reason: 'Scan bypassed because Real-time Protection is disabled in settings.',
          timestamp: new Date().toISOString()
        };
        setLatestScanResult(result);
        if (settings.saveHistory) addScanToHistory(result);
      }
      setIsLoading(false);
      return;
    }

    if (signal.aborted) return;
    updateProgress(15, 1, 'Checking local allowlist...');

    // Check if URL is in allowlist and should be auto-redirected
    // Normalize URL for comparison to handle trailing slashes and protocol differences
    const normalizedUrl = normalizeUrlForAllowlist(url);

    // Always check both state and localStorage (important for mobile race conditions)
    // On mobile, state might not be loaded yet when handleScan is called immediately
    let isInAllowlist = false;

    // Method 1: Check from state if loaded
    if (allowlistLoaded && allowlist.length > 0) {
      isInAllowlist = allowlist.some(allowedUrl => {
        const normalizedAllowed = normalizeUrlForAllowlist(allowedUrl);
        return normalizedAllowed === normalizedUrl;
      });
      console.debug('[LinkShield] Allowlist check from state:', isInAllowlist);
    }

    // Method 2: Always also check directly from localStorage (critical for mobile)
    // This ensures we catch allowlisted URLs even if state hasn't loaded yet
    if (!isInAllowlist) {
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          const storedAllowlist = localStorage.getItem('linkshield_allowlist');
          if (storedAllowlist) {
            const parsed = JSON.parse(storedAllowlist) as string[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              isInAllowlist = parsed.some(allowedUrl => {
                const normalizedAllowed = normalizeUrlForAllowlist(allowedUrl);
                return normalizedAllowed === normalizedUrl;
              });
              console.log('[LinkShield] Direct localStorage check result:', isInAllowlist, 'for URL:', url);

              // If found in localStorage but not in state, update state (sync issue)
              if (isInAllowlist && !allowlist.includes(url)) {
                console.log('[LinkShield] Found URL in localStorage but not in state, syncing...');
                // State will sync on next render, but this ensures immediate check works
              }
            }
          }
        }
      } catch (error) {
        console.warn('[LinkShield] Failed to check allowlist from localStorage:', error);
      }
    }

    if (isInAllowlist && !forceAnalysis) {
      console.debug('[LinkShield] URL found in allowlist, auto-redirecting:', url);

      // Add to history for record keeping
      const result: ScanResultItem = {
        id: Date.now().toString(),
        url,
        status: ScanStatus.SAFE,
        reason: 'This URL is on your allowlist and was automatically approved.',
        timestamp: new Date().toISOString(),
      };
      if (settings.saveHistory) {
        addScanToHistory(result);
      }

      // Show brief feedback message if this is an auto-scan
      if (isAutoScan) {
        setLatestScanResult({
          ...result,
          reason: 'Trusted URL - Redirecting immediately...'
        });

        // Immediate redirect for allowlisted URLs (no delay)
        setTimeout(() => {
          openExternally(url);
        }, 500); // Very brief delay just to show the message
      } else {
        // For manual scans, show the regular allowlist result
        setLatestScanResult(result);
      }

      setIsLoading(false);
      return;
    }

    if (signal.aborted) return;
    updateProgress(20, 1, 'Analyzing URL structure...');

    try {
      const originalUrl = url;
      let analysisUrl = url;
      let wasShortenedUrl = false;
      let shortUrlExpansionFailed = false;
      let expandedUrl: string | null = null;

      // Major feature: shortened URL detection + expansion
      try {
        const originalHost = new URL(originalUrl).hostname;
        wasShortenedUrl = isShortenerHostname(originalHost);
        if (wasShortenedUrl) {
          updateProgress(22, 1, 'Expanding shortened URL...');
          const expansion = await expandShortUrl(originalUrl, 5);
          if (expansion.success && expansion.finalUrl) {
            analysisUrl = expansion.finalUrl;
            expandedUrl = expansion.finalUrl;
          } else {
            shortUrlExpansionFailed = true;
          }
        }
      } catch {
        // If URL parsing/expansion fails, continue with original URL.
      }

      // 0. CRITICAL: Check for blocked domains FIRST (before any analysis)
      // These are temporary hosting/tunneling services commonly used by hackers
      let isBlockedDomain = false;
      try {
        updateProgress(25, 1, 'Checking domain reputation...');
        const hostname = new URL(analysisUrl).hostname;
        const { checkBlockedDomain } = await import('./services/phishingDetector');
        isBlockedDomain = checkBlockedDomain(hostname);

        if (isBlockedDomain) {
          console.warn(`[LinkShield] 🚫 AUTOMATIC BLOCK: Domain ${hostname} is in blocked list (temporary hosting/tunneling service)`);

          const result: ScanResultItem = {
            id: Date.now().toString(),
            url: originalUrl,
            status: ScanStatus.SUSPICIOUS,
            reason: `🚫 BLOCKED: This URL uses a temporary hosting/tunneling service (${hostname}) that is commonly used by hackers to host phishing sites. These services are automatically blocked for your safety.`,
            timestamp: new Date().toISOString(),
          };

          setLatestScanResult(result);
          addScanToHistory(result);
          setIsLoading(false);
          return; // Exit early - no further analysis needed
        }
      } catch (err) {
        console.warn('Blocked domain check failed:', err);
        // Continue with analysis if check fails
      }

      // ─── PHASE 2: Parallel independent checks ────────────────────────────────
      // heuristicResult is synchronous — run it immediately before the parallel block
      updateProgress(35, 2, 'Running security checks in parallel...');
      const heuristicResult = settings.heuristic
        ? analyzeUrlHeuristically(analysisUrl)
        : { score: 0, isSuspicious: false, reasons: [], classification: 'Safe' };

      const _hostname = new URL(analysisUrl).hostname;
      const _protocol = new URL(analysisUrl).protocol;

      const [
        riskResult,
        sslResult,
        domainInfo,
        contentAnalysisResultRaw,
        redirectChainResult,
      ] = await Promise.all([
        // DNS + HSTS risk score
        getRiskScoreForHostname(_hostname).catch((e: unknown) => {
          console.warn('Risk scoring failed:', e);
          return null as null;
        }),

        // SSL / TLS certificate validation
        validateCertificate(_hostname, _protocol).catch((e: unknown) => {
          console.warn('SSL validation failed:', e);
          return null as null;
        }),

        // Domain age / RDAP / IP geolocation
        import('./services/domainInfoService')
          .then((m) => m.getDomainInfo(_hostname))
          .catch((e: unknown) => {
            console.warn('Domain info lookup failed:', e);
            return null as null;
          }),

        // Website content fetch + analysis
        // Note: domainInfo not pre-passed here (runs in parallel); service fetches its own RDAP
        checkRateLimit(_hostname)
          ? analyzeWebsiteContent(analysisUrl).catch((e: unknown) => {
              console.warn('Content analysis failed:', e);
              return null as null;
            })
          : (console.log('[LinkShield] Rate limit exceeded for content analysis:', _hostname),
             Promise.resolve(null as null)),

        // Real redirect chain tracking — fires for every URL, not just shorteners
        getRedirectChain(analysisUrl).catch(() => ({ chain: [] as RedirectHop[], hopCount: 0, finalUrl: null as null })),
      ]);

      if (signal.aborted) return;
      updateProgress(80, 3, 'Collating results...');

      // ─── Post-parallel: apply DNS signal → heuristic (preserves original behaviour) ──
      let riskScoreReason: string | null = null;
      if (riskResult && riskResult.score >= 25) {
        heuristicResult.isSuspicious = true;
        riskScoreReason = [`Network risk score ${riskResult.score}/100.`]
          .concat(riskResult.reasons)
          .join(' ');
      }

      // ─── Post-parallel: age-based block flag (depends on domainInfo) ───────────
      let shouldBlockDueToAge = false;
      if (domainInfo?.domainAge !== null && domainInfo?.domainAge !== undefined && domainInfo.domainAge < 5) {
        shouldBlockDueToAge = true;
        console.warn(`[LinkShield] 🚫 BLOCKING: Domain is only ${domainInfo.domainAge} days old (less than 5 days)`);
      }

      // ─── Post-parallel: wire domainInfo into content result ─────────────────────
      let contentAnalysisResult: any = contentAnalysisResultRaw;
      const contentAnalysisError: string | null = null;
      if (contentAnalysisResult && domainInfo && contentAnalysisResult.analysis) {
        contentAnalysisResult.analysis.domainInfo = domainInfo;
      }

      // ─── Fallback when content fetch failed but domainInfo succeeded ────────────
      if (!contentAnalysisResult && domainInfo) {
        contentAnalysisResult = {
          isSuspicious: domainInfo.riskScore >= 30,
          score: Math.min(100, Math.round(domainInfo.riskScore + 10)),
          reasons: [
            'Page content could not be fetched; analysis is based on URL and domain metadata.',
            ...domainInfo.reasons,
          ],
          analysis: {
            title: null,
            metaDescription: null,
            formFields: [],
            images: [],
            textContent: {
              phishingKeywords: [],
              urgencyIndicators: [],
              brandMentions: [],
              suspiciousPhrases: [],
            },
            layout: {
              hasLoginForm: false,
              hasUrgencyElements: false,
              hasSuspiciousLayout: false,
              patterns: [],
            },
            security: {
              hasHttps: new URL(analysisUrl).protocol === 'https:',
              hasSecurityHeaders: false,
              certificateValid: new URL(analysisUrl).protocol === 'https:',
              redirects: [],
            },
            domainInfo,
          },
          warnings: contentAnalysisError ? [contentAnalysisError] : [],
        };
      }
      // ─── END PHASE 2 ──────────────────────────────────────────────────────────

      if (signal.aborted) return;
      updateProgress(85, 4, 'Finalizing Risk Scoring...');

      // 5. Final scoring engine (v2 - Balanced Rule-Based Scoring)
      let totalScore = 0; // base score 0
      const finalReasonParts: string[] = [];

      // Extract raw signals
      const parsedUrl = new URL(analysisUrl);
      const hostname = parsedUrl.hostname.toLowerCase();
      const domainTld = hostname.split('.').pop() || '';
      const usesIpAddress = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);
      const hasAtSymbol = analysisUrl.includes('@');
      const hasHyphenInDomain = hostname.includes('-');
      const subdomainCount = Math.max(0, hostname.split('.').length - 2);

      // Use real redirect chain from proxy (replaces always-empty contentAnalysis.security.redirects)
      const redirectCount = redirectChainResult?.hopCount ?? 0;
      const redirectChain: RedirectHop[] = redirectChainResult?.chain ?? [];
      console.log(`[LinkShield] Redirect chain: ${redirectCount} hops`, redirectChain.map(h => h.url));
      const hasHttpsValid = contentAnalysisResult?.analysis?.security?.hasHttps ?? parsedUrl.protocol === 'https:';

      const forms = contentAnalysisResult?.analysis?.formFields || [];
      const loginForm = forms.some((form: any) => form.isLoginForm);
      const inputFieldCount = forms.reduce((sum: number, form: any) => sum + ((form.fields || []).length), 0);
      const passwordField = forms.some((form: any) => (form.fields || []).some((field: any) => field.isPassword));
      const hasHiddenInputs = forms.some((form: any) => (form.fields || []).some((field: any) => field.type === 'hidden'));

      const externalFormAction = forms.some((form: any) => {
        const action = form?.action;
        if (!action) return false;
        try {
          return new URL(action, analysisUrl).hostname.toLowerCase() !== hostname;
        } catch { return false; }
      });

      const contentReasons = (contentAnalysisResult?.reasons || []).join(' ').toLowerCase();
      const heuristicReasons = (heuristicResult?.reasons || []).join(' ').toLowerCase();
      const brandImpersonation = contentReasons.includes('brand') || contentReasons.includes('impersonation') || heuristicReasons.includes('impersonation');
      const suspiciousTitle = !!contentAnalysisResult?.analysis?.title && /verify|urgent|suspended|login required|security alert/i.test(contentAnalysisResult.analysis.title);
      const scriptsFromTrustedCdnsOnly = !(contentAnalysisResult?.analysis?.images || []).some((img: any) => {
        try { return new URL(img?.src || '', analysisUrl).hostname.toLowerCase() !== hostname; } catch { return false; }
      });

      // Raw SLD — no normalization. getDomainCandidates() emits leet-normalized variants
      // (e.g. "google" from "g00gle"), which would incorrectly set hasExactBrandMatch = true
      // and trigger the trust override (score → 0) for a typosquat.
      // Guard: only trust the domain if the RAW second-level component matches a brand.
      const rawSLD = hostname.replace(/^www\./, '').split('.').slice(-2, -1)[0] || '';
      const hasExactBrandMatch = POPULAR_TARGET_BRANDS.includes(rawSLD);

      const domainCandidates = getDomainCandidates(hostname);
      let bestSimilarityScore = 0;
      // Only run similarity loop when it's not already an exact-brand domain
      if (!hasExactBrandMatch) {
        for (const brand of POPULAR_TARGET_BRANDS) {
          for (const candidate of domainCandidates) {
            // Inline leet normalization — catches g00gle, paypa1, p@ypal etc.
            const normalizedCandidate = candidate
              .replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e')
              .replace(/4/g, 'a').replace(/5/g, 's').replace(/6/g, 'g')
              .replace(/7/g, 't').replace(/@/g, 'a').replace(/\$/g, 's');
            const similarity = levenshteinSimilarity(normalizedCandidate, brand);
            if (similarity > bestSimilarityScore) bestSimilarityScore = similarity;
          }
        }
      }
      const typosquattingDetected = !hasExactBrandMatch && bestSimilarityScore > 0.8;

      // ====== 🚨 HIGH-RISK SIGNALS ======
      // Each check fires independently — typosquat + login form can both score
      if (brandImpersonation && loginForm) {
        totalScore += 50; finalReasonParts.push('High Risk: Brand impersonation with login form.');
      }
      if (externalFormAction) {
        totalScore += 40; finalReasonParts.push('High Risk: Form submits to external domain.');
      }
      if (typosquattingDetected) {
        totalScore += 35; finalReasonParts.push('High Risk: Typosquatting/Lookalike domain detected.');
      }

      if (redirectCount > 3) {
        totalScore += 30; finalReasonParts.push('High Risk: Excessive redirects.');
      }
      if (hasAtSymbol) {
        totalScore += 25; finalReasonParts.push('High Risk: "@" symbol in URL.');
      }
      if (usesIpAddress) {
        totalScore += 25; finalReasonParts.push('High Risk: Direct IP address usage.');
      }

      if (riskScoreReason) {
        const extractedRisk = parseInt(riskScoreReason.match(/\d+/)?.[0] || '0', 10);
        if (extractedRisk >= 35) {
          totalScore += 20; finalReasonParts.push('External Risk DB match.');
        }
      }

      // ====== 🔍 HEURISTIC SCORE CONTRIBUTION (Bug C fix) ======
      // heuristicResult.score was previously computed but discarded. It captures signals
      // not explicitly checked above: suspicious TLDs, excessive encoded chars, unusual
      // ports, phishing keywords in path, known IP-logging domains, etc.
      // Weight: 25% — reduced to limit double-counting with @/IP/brand checks above.
      if (settings.heuristic && heuristicResult.score > 0) {
        const heuristicContribution = Math.round(heuristicResult.score * 0.25);
        if (heuristicContribution > 0) {
          totalScore += heuristicContribution;
          finalReasonParts.push(`Heuristic analysis: +${heuristicContribution} pts (raw score ${heuristicResult.score}/100).`);
        }
      }

      // ====== 🔒 SSL/TLS SECURITY SIGNALS ======
      if (sslResult && sslResult.verified !== false) {
        if (!sslResult.valid) {
          totalScore += 20;
          sslResult.errors.forEach((err: string) => {
            if (!finalReasonParts.some(p => p.includes(err))) {
              finalReasonParts.push(`🔐 Security Risk: ${err}.`);
            }
          });
        }
        if (sslResult.findings && sslResult.findings.length > 0) {
          sslResult.findings.forEach((f: string) => {
            if (!finalReasonParts.some(p => p.includes(f))) {
              finalReasonParts.push(`TLS Note: ${f}`);
            }
          });
        }
      }

      // ====== ⚠️ MEDIUM-RISK SIGNALS ======
      const domainAgeDays = domainInfo?.domainAge ?? -1;
      if (domainAgeDays >= 0 && domainAgeDays < 30) {
        totalScore += 20; finalReasonParts.push('Suspicious: Domain is less than 30 days old.');
      }
      // ====== 🌐 DOMAIN INTELLIGENCE CONTRIBUTION (Bug A fix) ======
      // domainInfo.riskScore was previously computed but discarded. It captures signals
      // not above: domain resolves to no IP, suspicious ISP/hosting, country risk, IP age.
      // Weight: 10% — small weight because domain age is already scored above (+20).
      if (domainInfo && typeof domainInfo.riskScore === 'number' && domainInfo.riskScore > 0) {
        const domainIntelContribution = Math.round(domainInfo.riskScore * 0.10);
        if (domainIntelContribution > 0) {
          totalScore += domainIntelContribution;
          finalReasonParts.push(`Domain intelligence: +${domainIntelContribution} pts (raw score ${domainInfo.riskScore}/100).`);
        }
      }
      if (wasShortenedUrl && shortUrlExpansionFailed) {
        totalScore += 40;
        finalReasonParts.push('⚠️ Unable to verify shortened URL destination — treating as high risk');
      } else if (wasShortenedUrl) {
        totalScore += 15; finalReasonParts.push('Suspicious: URL shortener used.');
      }
      if (subdomainCount > 3) {
        totalScore += 15; finalReasonParts.push('Suspicious: Teritary or deeper subdomains detected.');
      }
      if (hasHyphenInDomain && totalScore > 20) {
        totalScore += 10; finalReasonParts.push('Suspicious: Hyphenated domain correlates with risk profile.');
      }
      if (suspiciousTitle) {
        totalScore += 10; finalReasonParts.push('Suspicious: Urgent/Security-focused page title.');
      }

      // ====== 📊 CONTEXT SIGNALS (NO SCORE IMPACT) ======
      if (forms.length > 1) {
        finalReasonParts.push(`Context: Multiple forms present on page (${forms.length}).`);
      }
      if (inputFieldCount >= 3) {
        finalReasonParts.push(`Context: Page requests user input (${inputFieldCount} fields).`);
      }
      if (passwordField && !brandImpersonation && !externalFormAction) {
        finalReasonParts.push('Context: Local password authentication field present.');
      }
      if (hasHiddenInputs) {
        finalReasonParts.push('Context: Page utilizes hidden form inputs.');
      }

      // ====== 🛡️ TRUST SIGNALS & OVERRIDES ======
      const isTrustedDomain = hasExactBrandMatch || domainTld === 'edu' || domainTld === 'gov';

      if (isTrustedDomain) {
        // Strong trust override: If it's a known popular verified domain
        totalScore = 0;
        finalReasonParts.push('Trust: Verified trusted domain. Proceed safely.');
      } else {
        if (domainAgeDays > 730) {
          totalScore -= 15; finalReasonParts.push('Trust: Domain registered > 2 years ago.');
        } else if (domainAgeDays > 180) {
          totalScore -= 10; finalReasonParts.push('Trust: Domain registered > 6 months ago.');
        }

        if (!externalFormAction && forms.length > 0) {
          totalScore -= 8; finalReasonParts.push('Trust: Form action safely matches domain.');
        }
        if (hasHttpsValid) {
          totalScore -= 5;
        }
        if (scriptsFromTrustedCdnsOnly) {
          totalScore -= 5;
        }
      }

      // ====== ⚖️ NORMALIZATION ======
      totalScore = Math.max(0, Math.min(100, totalScore));

      // Keep existing hard block score adjustment for extremely new domains BEFORE sensitivity
      if (shouldBlockDueToAge && domainInfo && !isTrustedDomain) {
        totalScore = 100;
        if (!finalReasonParts[0]?.includes('BLOCKED')) finalReasonParts.unshift(`🚫 BLOCKED: Domain is only ${domainInfo.domainAge} days old (less than 5 days).`);
      }

      // ====== ⚙️ SENSITIVITY CONTROL ======
      if (!isTrustedDomain) {
        if (settings.sensitivity === 'High') {
          totalScore += 10; finalReasonParts.push('(Sensitivity High: +10)');
        } else if (settings.sensitivity === 'Low') {
          totalScore -= 10; finalReasonParts.push('(Sensitivity Low: -10)');
        }
      }
      totalScore = Math.max(0, Math.min(100, Math.round(totalScore))); // Normalize again

      let riskCategory: 'DANGEROUS' | 'SUSPICIOUS' | 'SAFE';
      let finalStatus: ScanStatus;

      // ====== 🚦 FINAL VERDICT STRICTLY BY SCORE ======
      if (totalScore >= 51) {
        riskCategory = 'DANGEROUS';
        finalStatus = ScanStatus.ERROR; // "Block by default, strong warning"
        if (!finalReasonParts[0]?.includes('🚨') && !finalReasonParts[0]?.includes('🚫')) {
          finalReasonParts.unshift('🚨 DANGEROUS classification triggered. Access highly discouraged.');
        }
      } else if (totalScore >= 21) {
        riskCategory = 'SUSPICIOUS';
        finalStatus = ScanStatus.SUSPICIOUS; // "Show warning, allow user to proceed"
        if (strictResult.status === UrIResultStatus.SUSPICIOUS && !finalReasonParts.some(p => p.includes(strictResult.triggerRule || ''))) {
          finalReasonParts.unshift(`⚠️ STRICT WARNING: ${strictResult.triggerRule}. ${strictResult.reason}`);
        }
      } else {
        riskCategory = 'SAFE';
        finalStatus = ScanStatus.SAFE; // "No blocking, no red warning screen"
      }

      if (finalReasonParts.length === 0) {
        finalReasonParts.push("Heuristic, network, and domain checks found no immediate threats.");
      }

      // Add overall confidence score
      finalReasonParts.push(`Overall risk score: ${Math.round(totalScore)}/100`);

      updateProgress(100, 4, 'Analysis Complete');

      const result: ScanResultItem = {
        id: Date.now().toString(),
        url: originalUrl,
        ...(expandedUrl && expandedUrl !== originalUrl ? { expandedUrl } : {}),
        status: finalStatus,
        riskCategory,
        reason: finalReasonParts.join(' '),
        timestamp: new Date().toISOString(),
        contentAnalysis: contentAnalysisResult ? {
          score: contentAnalysisResult.score,
          isSuspicious: contentAnalysisResult.isSuspicious,
          reasons: contentAnalysisResult.reasons,
          warnings: contentAnalysisResult.warnings,
          analysis: contentAnalysisResult.analysis
        } : undefined
      };

      setLatestScanResult(result);
      if (settings.saveHistory) {
        addScanToHistory(result);
      }

      // REDIRECT LOGIC: Moved to useEffect below with a consistent 2s delay 
      // This ensures the user sees the "SAFE" result before being whisked away.

    } catch (err) {
      // This outer catch is for truly unexpected errors.
      console.error('Scan failed unexpectedly:', err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during the scan.';
      setError(errorMessage);
      const errorResult: ScanResultItem = {
        id: Date.now().toString(),
        url: url,
        status: ScanStatus.ERROR,
        reason: errorMessage,
        timestamp: new Date().toISOString(),
      };
      setLatestScanResult(errorResult);
    } finally {
      setIsLoading(false);
    }
  }, [addScanToHistory, allowlist]);

  // Main entry point for scanning - shows choice dialog first
  const handleScan = useCallback((url: string) => {
    setPendingUrl(url);
  }, []);

  const handleAnalyzeChoice = useCallback(() => {
    if (pendingUrl) {
      const url = pendingUrl;
      setPendingUrl(null);
      performAnalysis(url);
    }
  }, [pendingUrl, performAnalysis]);

  const handleOpenDirectlyChoice = useCallback(() => {
    if (pendingUrl) {
      const url = pendingUrl;
      setPendingUrl(null);
      setIsAutoScan(false); // Reset auto-scan if opening directly
      openExternally(url);
    }
  }, [pendingUrl, openExternally]);

  const handleCancelChoice = useCallback(() => {
    setPendingUrl(null);
    setIsAutoScan(false); // Reset auto-scan state if cancelled
  }, []);

  const handleCancelScan = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsLoading(false);
    setIsAutoScan(false);
    setScanProgress(0);
    setActiveStep(1);
    setCurrentTechnique('Cancelled');
    setPendingUrl(null);
  }, []);

  const handleScanAnother = useCallback(() => {
    // In-place reset only; no navigation reload or remount.
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setError(null);
    setLatestScanResult(null);
    setIsLoading(false);
    setScanProgress(0);
    setActiveStep(1);
    setCurrentTechnique('Initializing');
    setPendingUrl(null);
    setIsAutoScan(false);
    setScanFormResetToken((v) => v + 1);
    setCurrentView(View.SCANNER);
  }, []);

  const openDefaultBrowserSettings = useCallback(() => {
    try {
      const nativeBridge = (window as any).LinkShieldNative;
      if (nativeBridge?.openDefaultBrowserSettings) {
        nativeBridge.openDefaultBrowserSettings();
      }
    } catch (e) {
      console.warn('[LinkShield] Failed to open default browser settings', e);
    } finally {
      setShowDefaultBrowserPrompt(false);
      try {
        localStorage.setItem('linkshield_default_browser_prompt_dismissed', '1');
      } catch { }
    }
  }, []);

  const handleQRScan = useCallback((scannedUrl: string) => {
    console.log('[LinkShield] QR Code scanned:', scannedUrl);
    // Use the existing logic to check/format URL
    let formatted = scannedUrl.trim();
    if (!/^https?:\/\//i.test(formatted)) {
      // If no protocol, assumed to be a URL but might just be text
      // We'll append https:// if it looks like a domain, otherwise might fail validation
      if (formatted.includes('.') && !formatted.includes(' ')) {
        formatted = `https://${formatted}`;
      }
    }

    // Auto-scan the result
    setIsAutoScan(true);
    handleScan(formatted);
  }, [handleScan]);

  // Global deep link handler for Android (defined after dependencies to satisfy TS ordering)
  const handleDeepLink = useCallback((url: string) => {
    console.debug('[LinkShield] Deep link received:', url);
    const target = extractUrlFromString(url);
    console.debug('[LinkShield] Extracted target URL:', target);
    if (target && lastScannedUrlRef.current !== target) {
      console.debug('[LinkShield] Starting auto-scan for:', target);
      lastScannedUrlRef.current = target;
      setIsAutoScan(true);
      handleScan(target);
    } else if (target) {
      console.debug('[LinkShield] URL already scanned, skipping:', target);
    } else {
      console.warn('[LinkShield] Could not extract URL from deep link:', url);
    }
  }, [extractUrlFromString, handleScan]);

  // Update global QR scanner state whenever it changes
  useEffect(() => {
    if ((window as any).linkShieldApp) {
      // Update the property which will trigger the setter that updates native interface
      (window as any).linkShieldApp._isQRScannerActive = isQRScannerActive;
      (window as any).linkShieldApp.isQRScannerActive = isQRScannerActive;

      // Also update native interface directly if available
      if ((window as any).LinkShieldNative && (window as any).LinkShieldNative.setQRScannerActive) {
        (window as any).LinkShieldNative.setQRScannerActive(isQRScannerActive);
      }
    }
  }, [isQRScannerActive]);

  useEffect(() => {
    // Expose deep link handler and QR scanner state globally for Android
    const app = {
      handleDeepLink: handleDeepLink,
      _isQRScannerActive: isQRScannerActive,
      handleBackButton: async () => {
        console.log('[LinkShield] handleBackButton called, isQRScannerActive:', isQRScannerActive);
        // Always try to stop scanner if it exists, regardless of state
        if (qrScannerStopRef.current) {
          await qrScannerStopRef.current();
        }
        setIsQRScannerActive(false);
        setCurrentView(View.SCANNER);
        // Update native interface
        if ((window as any).LinkShieldNative && (window as any).LinkShieldNative.setQRScannerActive) {
          (window as any).LinkShieldNative.setQRScannerActive(false);
        }
      }
    };

    // Use property descriptor to sync with native interface
    Object.defineProperty(app, 'isQRScannerActive', {
      get: function () { return this._isQRScannerActive || false; },
      set: function (value) {
        this._isQRScannerActive = value;
        // Update native interface when set
        if ((window as any).LinkShieldNative && (window as any).LinkShieldNative.setQRScannerActive) {
          (window as any).LinkShieldNative.setQRScannerActive(value);
        }
      },
      enumerable: true,
      configurable: true
    });

    (window as any).linkShieldApp = app;

    // Initialize native interface with current state
    if ((window as any).LinkShieldNative && (window as any).LinkShieldNative.setQRScannerActive) {
      (window as any).LinkShieldNative.setQRScannerActive(isQRScannerActive);
    }

    const maybeScanFromLocation = () => {
      // Don't auto-scan if user manually clicked proceed
      if (userProceededRef.current) return;

      const formattedUrl = getUrlToScanFromLocation();
      if (!formattedUrl) return;
      if (lastScannedUrlRef.current === formattedUrl) return; // prevent duplicate scans
      lastScannedUrlRef.current = formattedUrl;
      setIsAutoScan(true);
      setShowHero(false);
      handleScan(formattedUrl);
    };

    // Initial check on mount
    maybeScanFromLocation();

    // Listen for changes to the URL (e.g., redirects that modify hash/search)
    const onPopState = () => maybeScanFromLocation();
    const onHashChange = () => maybeScanFromLocation();
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);

    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
      // Clean up global handler
      if ((window as any).linkShieldApp) {
        delete (window as any).linkShieldApp;
      }
    };
  }, [getUrlToScanFromLocation, handleScan, handleDeepLink]);

  // Fallback: some redirectors update the URL shortly after load. Poll briefly.
  useEffect(() => {
    let attempts = 0;
    const maxAttempts = 10; // ~5 seconds total
    const interval = setInterval(async () => {
      if (lastScannedUrlRef.current || userProceededRef.current) {
        clearInterval(interval);
        return;
      }
      attempts++;
      try {
        // Check window location
        const fromLoc = getUrlToScanFromLocation();
        if (fromLoc && lastScannedUrlRef.current !== fromLoc) {
          lastScannedUrlRef.current = fromLoc;
          setIsAutoScan(true);
          setShowHero(false);
          handleScan(fromLoc);
          clearInterval(interval);
          return;
        }
        // On native, also re-check launch URL in case it arrives slightly later
        if (Capacitor.isNativePlatform()) {
          try {
            const { App } = await import('@capacitor/app');
            const launch = await App.getLaunchUrl();
            const raw = (launch as any)?.url as string | undefined;
            if (raw) {
              const target = extractUrlFromString(raw);
              if (target && lastScannedUrlRef.current !== target) {
                lastScannedUrlRef.current = target;
                setIsAutoScan(true);
                setShowHero(false);
                handleScan(target);
                clearInterval(interval);
                return;
              }
            }
          } catch { }
        }
      } catch { }
      if (attempts >= maxAttempts) clearInterval(interval);
    }, 500);

    return () => clearInterval(interval);
  }, [getUrlToScanFromLocation, handleScan, extractUrlFromString]);

  // Native deep-links/intents: capture initial launch URL and subsequent appUrlOpen events
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let removeListener: (() => void) | undefined;
    (async () => {
      try {
        const { App } = await import('@capacitor/app');
        // Initial launch URL
        try {
          const launch = await App.getLaunchUrl();
          const raw = (launch as any)?.url as string | undefined;
          if (raw) {
            const target = extractUrlFromString(raw);
            if (target && lastScannedUrlRef.current !== target) {
              lastScannedUrlRef.current = target;
              setIsAutoScan(true);
              setShowHero(false);
              handleScan(target);
            }
          }
        } catch (e) {
          console.warn('[LinkShield] getLaunchUrl failed', e);
        }
        // Subsequent deep links while app is running
        const sub = await App.addListener('appUrlOpen', (data) => {
          try {
            const raw = (data as any)?.url as string | undefined;
            if (!raw) return;
            const target = extractUrlFromString(raw);
            if (target && lastScannedUrlRef.current !== target) {
              lastScannedUrlRef.current = target;
              setIsAutoScan(true);
              setShowHero(false);
              handleScan(target);
            }
          } catch (err) {
            console.warn('[LinkShield] appUrlOpen handler failed', err);
          }
        });
        removeListener = () => { try { sub.remove(); } catch { } };
      } catch (e) {
        console.warn('[LinkShield] Capacitor App plugin not available:', e);
      }
    })();
    return () => {
      if (removeListener) removeListener();
    };
  }, [extractUrlFromString, handleScan]);

  useEffect(() => {
    // Automatically redirect to SAFE links after a 2-second delay
    // This allows the user to see the "SAFE" result before being redirected
    if (latestScanResult?.status === ScanStatus.SAFE) {
      // Skip auto-redirect if the URL was already handled by specific allowlist logic
      if (latestScanResult.reason.includes('Redirecting immediately')) {
        return; 
      }

      console.log('[LinkShield] Detected SAFE link. Queuing automatic redirect in 2s...');
      const timer = setTimeout(() => {
        openExternally(latestScanResult.url);
      }, 2000); // Precise 2-second delay as requested

      return () => clearTimeout(timer); 
    }
  }, [latestScanResult, openExternally]);

  // Handle Android back button
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const handleBackButton = async () => {
      // Case 1: If QR scanner is active, stop it and return to home page (don't close app)
      if (isQRScannerActive) {
        console.log('[LinkShield] Back button pressed while QR scanner active, stopping scanner and returning to home');
        try {
          // Stop scanner first
          if (qrScannerStopRef.current) {
            await qrScannerStopRef.current();
          }
        } catch (e) {
          console.warn('[LinkShield] Error stopping QR scanner:', e);
        }
        // Close scanner and ensure we're on scanner view (home page)
        setIsQRScannerActive(false);
        setCurrentView(View.SCANNER);
        // Update global state for MainActivity check
        if ((window as any).linkShieldApp) {
          (window as any).linkShieldApp.isQRScannerActive = false;
        }
        // Prevent default back behavior - don't close the app, just return to home
        // In Capacitor, handling the backButton event automatically prevents default
        return;
      }

      // Case 2: If we're not on the scanner view (home), navigate back to home first
      // This allows users to navigate back from history/allowlist views
      if (currentView !== View.SCANNER) {
        console.log('[LinkShield] Back button pressed on non-home view, navigating to home');
        setCurrentView(View.SCANNER);
        // Prevent default back behavior - navigate to home instead of closing
        // In Capacitor, handling the backButton event automatically prevents default
        return;
      }

      // Case 3: We're on home page (scanner view) and QR scanner is NOT active
      // Close the app
      console.log('[LinkShield] Back button pressed on home screen (not in QR scanner), closing app');
      try {
        const { App } = await import('@capacitor/app');
        App.exitApp();
      } catch (e) {
        console.warn('[LinkShield] Failed to exit app:', e);
        // Fallback: try to close via window (won't work on native but harmless)
        if (typeof window !== 'undefined' && (window as any).close) {
          (window as any).close();
        }
      }
    };

    // Add back button listener
    let removeListener: (() => void) | undefined;
    (async () => {
      try {
        const { App } = await import('@capacitor/app');
        const listener = await App.addListener('backButton', handleBackButton);
        removeListener = () => { try { listener.remove(); } catch { } };
      } catch (e) {
        console.warn('[LinkShield] Could not add back button listener:', e);
      }
    })();

    return () => {
      if (removeListener) removeListener();
    };
  }, [currentView, isQRScannerActive]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const dismissed = localStorage.getItem('linkshield_default_browser_prompt_dismissed') === '1';
      if (dismissed) return;
      const nativeBridge = (window as any).LinkShieldNative;
      const isDefault = !!nativeBridge?.isDefaultBrowser?.();
      if (!isDefault) {
        setShowDefaultBrowserPrompt(true);
      }
    } catch {
      // Best effort; no-op.
    }
  }, []);

  const renderView = () => {
    switch (currentView) {
      case View.SCANNER:
        if (isAutoScan) {
          return (
            <div className="flex flex-col gap-8">
              {isLoading && !latestScanResult && (
                <ScanningView
                  progress={scanProgress}
                  activeStep={activeStep}
                  currentTechnique={currentTechnique}
                  onCancel={handleCancelScan}
                />
              )}
              {error && <p className="text-center text-danger">Error: {error}</p>}
              {latestScanResult && (
                <>
                  {/* Show special component for allowlisted URLs */}
                  {latestScanResult.reason.includes('Redirecting immediately') ? (
                    <AllowlistRedirectMessage url={latestScanResult.url} />
                  ) : (
                    <>
                      {latestScanResult.status === ScanStatus.SAFE && (
                        <div className="text-center p-4 text-lg text-success font-semibold animate-popIn">
                          <p>Link is safe! Redirecting you shortly...</p>
                        </div>
                      )}
                      <ScanResultDisplay result={latestScanResult} allowlist={allowlist} addUrlToAllowlist={addUrlToAllowlist} onProceed={openExternally} onReport={handleReport} onBlock={handleBlock} onScanAnother={handleScanAnother} />
                    </>
                  )}
                </>
              )}
            </div>
          );
        }
        return (
          <div className="flex flex-col gap-8">
            <UrlInputForm
              onScan={handleScan}
              isLoading={isLoading}
              resetTrigger={scanFormResetToken}
              onQRScan={handleQRScan}
              onQRScanStateChange={setIsQRScannerActive}
              onQRStopFunctionReady={(stopFn) => { qrScannerStopRef.current = stopFn; }}
              isQRScannerActive={isQRScannerActive}
            />
            {isLoading && !latestScanResult ? (
              <ScanningView
                progress={scanProgress}
                activeStep={activeStep}
                currentTechnique={currentTechnique}
                onCancel={handleCancelScan}
              />
            ) : null}
            {error && <p className="text-center text-danger">Error: {error}</p>}
            {latestScanResult ? (
              <ScanResultDisplay result={latestScanResult} allowlist={allowlist} addUrlToAllowlist={addUrlToAllowlist} onProceed={openExternally} onReport={handleReport} onBlock={handleBlock} onScanAnother={handleScanAnother} />
            ) : (
              <RecentScans history={history} onViewAll={() => setCurrentView(View.HISTORY)} />
            )}
          </div>
        );
      case View.HISTORY:
        return <HistoryView history={history} />;
      case View.ALLOWLIST:
        return <AllowlistView
          allowlist={allowlist}
          addUrl={addUrlToAllowlist}
          removeUrl={removeUrlFromAllowlist}
          clearAll={clearAllowlist}
        />;
      case View.GAMING:
        return <GamesView />;
      case View.SETTINGS:
        return <SettingsView clearHistory={() => {
          clearHistory();
          showSuccess("History Cleared", "Your scan history has been successfully cleared.", 3000);
        }} />;
      default:
        return null;
    }
  }

  return (
    <div className="min-h-[100dvh] bg-background font-sans text-text flex flex-col items-center">
      {showHero && <HeroScreen onComplete={() => setShowHero(false)} />}
      <div
        className="w-full h-full max-w-lg mx-auto flex flex-col relative pb-20 px-4 sm:px-6"
        style={{ paddingTop: 'max(24px, env(safe-area-inset-top))' }}
      >
        {/* Header Block Configuration */}
        <div className="w-full mb-4">
          <Header />
        </div>

        <main className="flex-1 min-h-0 flex flex-col animate-fadeIn">
          {renderView()}
        </main>

        <BottomNav currentView={currentView} setCurrentView={setCurrentView} />
      </div>

      {/* Toast Notifications */}
      <ToastManager toasts={toasts} removeToast={removeToast} />

      {/* Choice Dialog */}
      {pendingUrl && (
        <ScanChoiceDialog
          url={pendingUrl}
          onAnalyze={handleAnalyzeChoice}
          onOpenDirectly={handleOpenDirectlyChoice}
          onCancel={handleCancelChoice}
        />
      )}

      {/* Premium default-browser prompt */}
      {showDefaultBrowserPrompt && (
        <DefaultBrowserPrompt
          onConfirm={openDefaultBrowserSettings}
          onCancel={() => {
            setShowDefaultBrowserPrompt(false);
            try {
              localStorage.setItem('linkshield_default_browser_prompt_dismissed', '1');
            } catch { }
          }}
        />
      )}
    </div>
  );
};

export default App;