import { useState, useEffect, useCallback } from 'react';

const ALLOWLIST_KEY = 'linkshield_allowlist';

export const useAllowlist = () => {
  const [allowlist, setAllowlist] = useState<string[]>([]);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  useEffect(() => {
    // Load allowlist from localStorage
    const loadAllowlist = () => {
      try {
        // Check if localStorage is available (important for mobile)
        if (typeof localStorage === 'undefined' || !localStorage) {
          console.warn('[LinkShield] localStorage not available yet, retrying...');
          // Retry after a short delay on mobile (up to 5 times)
          const retryCount = (loadAllowlist as any).retryCount || 0;
          if (retryCount < 5) {
            (loadAllowlist as any).retryCount = retryCount + 1;
            setTimeout(loadAllowlist, 100);
            return;
          } else {
            console.error('[LinkShield] localStorage not available after retries');
            setIsLoaded(true);
            return;
          }
        }
        
        const storedAllowlist = localStorage.getItem(ALLOWLIST_KEY);
        if (storedAllowlist) {
          const parsed = JSON.parse(storedAllowlist);
          if (Array.isArray(parsed)) {
            setAllowlist(parsed);
            console.log('[LinkShield] Allowlist loaded from localStorage:', parsed.length, 'items');
          } else {
            console.warn('[LinkShield] Invalid allowlist format in localStorage');
            setAllowlist([]);
          }
        } else {
          console.log('[LinkShield] No allowlist found in localStorage');
          setAllowlist([]);
        }
        setIsLoaded(true);
      } catch (error) {
        console.error('[LinkShield] Failed to load allowlist from localStorage:', error);
        try {
          localStorage.removeItem(ALLOWLIST_KEY);
        } catch {}
        setAllowlist([]);
        setIsLoaded(true); // Mark as loaded even on error to prevent infinite retries
      }
    };
    
    loadAllowlist();
    
    // Listen for storage changes (e.g., from other tabs or manual localStorage updates)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === ALLOWLIST_KEY) {
        console.log('[LinkShield] Allowlist changed in storage, reloading...');
        loadAllowlist();
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);
  
  // Helper function to normalize URLs for comparison
  const normalizeUrlForComparison = useCallback((url: string): string => {
    try {
      const urlObj = new URL(url);
      let normalizedPath = urlObj.pathname.replace(/\/+$/, '') || '/';
      if (normalizedPath !== '/' && normalizedPath.endsWith('/')) {
        normalizedPath = normalizedPath.slice(0, -1);
      }
      const normalized = `https://${urlObj.hostname}${normalizedPath}${urlObj.search}${urlObj.hash}`;
      return normalized.toLowerCase();
    } catch {
      return url.toLowerCase().replace(/\/+$/, '');
    }
  }, []);
  
  // Helper function to check allowlist directly from localStorage (for immediate checks)
  // Uses normalization to handle URL variations
  const checkAllowlistDirectly = useCallback((url: string): boolean => {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) {
        return false;
      }
      const storedAllowlist = localStorage.getItem(ALLOWLIST_KEY);
      if (!storedAllowlist) return false;
      
      const parsed = JSON.parse(storedAllowlist) as string[];
      if (!Array.isArray(parsed)) return false;
      
      const normalizedUrl = normalizeUrlForComparison(url);
      return parsed.some(allowedUrl => {
        const normalizedAllowed = normalizeUrlForComparison(allowedUrl);
        return normalizedAllowed === normalizedUrl;
      });
    } catch {
      return false;
    }
  }, [normalizeUrlForComparison]);

  const addUrlToAllowlist = useCallback((url: string) => {
    setAllowlist(prevAllowlist => {
      // Check if already exists (with normalization)
      const normalizedNew = normalizeUrlForComparison(url);
      const alreadyExists = prevAllowlist.some(existing => {
        const normalizedExisting = normalizeUrlForComparison(existing);
        return normalizedExisting === normalizedNew;
      });
      
      if (alreadyExists) {
        console.log('[LinkShield] URL already in allowlist:', url);
        return prevAllowlist;
      }
      
      const newAllowlist = [url, ...prevAllowlist];
      try {
        // Save to localStorage immediately (critical for mobile)
        if (typeof localStorage !== 'undefined' && localStorage) {
          localStorage.setItem(ALLOWLIST_KEY, JSON.stringify(newAllowlist));
          console.log('[LinkShield] URL added to allowlist and saved to localStorage:', url);
        }
      } catch (error) {
        console.error('[LinkShield] Failed to save allowlist to localStorage:', error);
      }
      return newAllowlist;
    });
  }, [normalizeUrlForComparison]);
  
  const removeUrlFromAllowlist = useCallback((url: string) => {
    setAllowlist(prevAllowlist => {
      const newAllowlist = prevAllowlist.filter(item => item !== url);
      try {
        localStorage.setItem(ALLOWLIST_KEY, JSON.stringify(newAllowlist));
      } catch (error) {
        console.error('Failed to save allowlist to localStorage:', error);
      }
      return newAllowlist;
    });
  }, []);

  const clearAllowlist = useCallback(() => {
    setAllowlist([]);
    try {
      localStorage.removeItem(ALLOWLIST_KEY);
    } catch (error) {
      console.error('Failed to clear allowlist in localStorage:', error);
    }
  }, []);

  return { allowlist, addUrlToAllowlist, removeUrlFromAllowlist, clearAllowlist, isLoaded, checkAllowlistDirectly };
};