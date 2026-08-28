/**
 * SSL/TLS Certificate Validation Service for LinkShield.
 * Uses backend proxy when available, native Android TLS inspection on device,
 * then Capacitor HTTP as a last resort before treating the check as inconclusive.
 */

import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { getProxyBaseUrl } from './proxyConfig';

export interface SSLValidationResult {
  valid: boolean;
  protocol: string;
  issuer: string | null;
  expiryDate: string | null;
  domainMatch: boolean;
  errors: string[];
  findings: string[];
  /** False when we could not run a real check (should not increase risk score). */
  verified?: boolean;
}

const httpFailure = (): SSLValidationResult => ({
  valid: false,
  protocol: 'http',
  issuer: null,
  expiryDate: null,
  domainMatch: false,
  errors: ['No secure HTTPS connection'],
  findings: ['Site is using unencrypted HTTP protocol. Data can be intercepted.'],
  verified: true,
});

const inconclusiveHttps = (): SSLValidationResult => ({
  valid: true,
  protocol: 'https',
  issuer: null,
  expiryDate: null,
  domainMatch: true,
  errors: [],
  findings: [],
  verified: false,
});

const normalizeHostname = (hostname: string): string =>
  hostname.trim().toLowerCase().replace(/^www\./, '');

const isTlsRelatedError = (message: string): boolean =>
  /ssl|tls|certificate|handshake|trust anchor|cert|hostname/i.test(message);

const validateViaProxy = async (hostname: string): Promise<SSLValidationResult | null> => {
  const proxyBase = getProxyBaseUrl();

  try {
    const response = await fetch(
      `${proxyBase}/api/ssl/validate?hostname=${encodeURIComponent(hostname)}`,
      { signal: AbortSignal.timeout(12000) }
    );

    if (response.ok) {
      const result = (await response.json()) as SSLValidationResult;
      return { ...result, verified: true };
    }
  } catch (error) {
    console.warn('[LinkShield] SSL proxy unavailable:', error);
  }

  return null;
};

const validateViaNative = (hostname: string): SSLValidationResult | null => {
  try {
    const native = (window as any).LinkShieldNative;
    if (!native?.validateSslCertificate) return null;

    const raw = native.validateSslCertificate(hostname);
    if (!raw || typeof raw !== 'string') return null;

    const result = JSON.parse(raw) as SSLValidationResult;
    return { ...result, verified: true };
  } catch (error) {
    console.warn('[LinkShield] Native SSL validation failed:', error);
    return null;
  }
};

const validateViaCapacitorHttp = async (hostname: string): Promise<SSLValidationResult | null> => {
  if (!Capacitor.isNativePlatform()) return null;

  const methods: Array<'HEAD' | 'GET'> = ['HEAD', 'GET'];

  for (const method of methods) {
    try {
      const response = await CapacitorHttp.request({
        url: `https://${hostname}/`,
        method,
        connectTimeout: 10000,
        readTimeout: 10000,
        headers: method === 'GET' ? { Range: 'bytes=0-0' } : undefined,
      });

      if (response.status >= 200 && response.status < 500) {
        return {
          valid: true,
          protocol: 'https',
          issuer: null,
          expiryDate: null,
          domainMatch: true,
          errors: [],
          findings: ['HTTPS connection established with a valid TLS handshake.'],
          verified: true,
        };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (isTlsRelatedError(message)) {
        return {
          valid: false,
          protocol: 'unknown',
          issuer: null,
          expiryDate: null,
          domainMatch: false,
          errors: ['TLS handshake failed'],
          findings: [`Certificate validation failed: ${message}`],
          verified: true,
        };
      }
    }
  }

  return null;
};

const validateViaBrowserFetch = async (hostname: string): Promise<SSLValidationResult | null> => {
  const attempts = [
    { method: 'HEAD' as const, url: `https://${hostname}/` },
    { method: 'GET' as const, url: `https://${hostname}/` },
  ];

  for (const attempt of attempts) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const response = await fetch(attempt.url, {
        method: attempt.method,
        mode: 'no-cors',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      // Opaque no-cors responses still mean the TLS handshake succeeded in the browser.
      if (response.type === 'opaque' || response.ok) {
        return {
          valid: true,
          protocol: 'https',
          issuer: null,
          expiryDate: null,
          domainMatch: true,
          errors: [],
          findings: ['HTTPS endpoint is reachable from this device.'],
          verified: true,
        };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (isTlsRelatedError(message)) {
        return {
          valid: false,
          protocol: 'unknown',
          issuer: null,
          expiryDate: null,
          domainMatch: false,
          errors: ['TLS handshake failed'],
          findings: [`Certificate validation failed: ${message}`],
          verified: true,
        };
      }
    }
  }

  return null;
};

/**
 * Validates the SSL/TLS state of a hostname.
 */
export const validateCertificate = async (
  hostname: string,
  protocol: string
): Promise<SSLValidationResult> => {
  if (protocol !== 'https:') {
    return httpFailure();
  }

  const normalizedHost = normalizeHostname(hostname);

  const proxyResult = await validateViaProxy(normalizedHost);
  if (proxyResult) return proxyResult;

  const nativeResult = validateViaNative(normalizedHost);
  if (nativeResult) return nativeResult;

  const capacitorResult = await validateViaCapacitorHttp(normalizedHost);
  if (capacitorResult) return capacitorResult;

  const browserResult = await validateViaBrowserFetch(normalizedHost);
  if (browserResult) return browserResult;

  // Do not treat an unreachable verification backend as a certificate failure.
  return inconclusiveHttps();
};
