/**
 * Cross-platform HTTP helpers.
 * Uses CapacitorHttp on native (bypasses CORS) and fetch on web.
 */

import { Capacitor, CapacitorHttp } from '@capacitor/core';

export type FetchTextResult = {
  data: string;
  status: number;
  headers: Record<string, string>;
  url: string;
};

const normalizeHeaders = (headers: Record<string, unknown> | undefined): Record<string, string> => {
  if (!headers) return {};
  const normalized: Record<string, string> = {};
  Object.entries(headers).forEach(([key, value]) => {
    normalized[key.toLowerCase()] = String(value);
  });
  return normalized;
};

export async function fetchJson<T = unknown>(url: string, timeoutMs = 5000): Promise<T | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const response = await CapacitorHttp.get({
        url,
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
        responseType: 'json',
      });
      if (response.status >= 200 && response.status < 300) {
        return response.data as T;
      }
    } catch (error) {
      console.warn('[LinkShield] Native JSON fetch failed:', url, error);
    }
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchText(
  url: string,
  options: { method?: string; headers?: Record<string, string>; timeoutMs?: number } = {}
): Promise<FetchTextResult | null> {
  const { method = 'GET', headers = {}, timeoutMs = 10000 } = options;
  const requestHeaders = {
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'User-Agent': 'LinkShield-Security-Scanner/1.0',
    ...headers,
  };

  if (Capacitor.isNativePlatform()) {
    try {
      const response = await CapacitorHttp.request({
        url,
        method,
        headers: requestHeaders,
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
        responseType: 'text',
      });

      if (response.status >= 200 && response.status < 500) {
        const data =
          typeof response.data === 'string'
            ? response.data
            : response.data != null
              ? JSON.stringify(response.data)
              : '';

        return {
          data,
          status: response.status,
          headers: normalizeHeaders(response.headers as Record<string, unknown>),
          url,
        };
      }
    } catch (error) {
      console.warn('[LinkShield] Native text fetch failed:', url, error);
    }
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      signal: controller.signal,
      redirect: 'follow',
    });
    clearTimeout(timeoutId);

    if (!response.ok) return null;

    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key.toLowerCase()] = value;
    });

    return {
      data: await response.text(),
      status: response.status,
      headers: responseHeaders,
      url: response.url || url,
    };
  } catch {
    return null;
  }
}
