/**
 * Base URL for the LinkShield backend proxy (content fetch, SSL checks).
 * Set VITE_PROXY_URL in .env.local for non-localhost deployments.
 */
export const getProxyBaseUrl = (): string => {
  const fromEnv = import.meta.env.VITE_PROXY_URL;
  if (fromEnv && typeof fromEnv === 'string' && fromEnv.trim()) {
    return fromEnv.trim().replace(/\/$/, '');
  }
  return 'http://localhost:3001';
};
