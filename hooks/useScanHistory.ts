
import { useState, useEffect, useCallback } from 'react';
import { ScanResultItem } from '../types';

const HISTORY_KEY = 'phishguard_scan_history';

export const useScanHistory = () => {
  const [history, setHistory] = useState<ScanResultItem[]>([]);

  useEffect(() => {
    try {
      const storedHistory = localStorage.getItem(HISTORY_KEY);
      if (storedHistory) {
        setHistory(JSON.parse(storedHistory));
      }
    } catch (error) {
      console.error('Failed to load scan history from localStorage:', error);
      localStorage.removeItem(HISTORY_KEY);
    }
  }, []);

  const addScanToHistory = useCallback((result: ScanResultItem) => {
    setHistory(prevHistory => {
      const newHistory = [result, ...prevHistory].slice(0, 50); // Keep last 50 scans
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
      } catch (error) {
        console.error('Failed to save scan history to localStorage:', error);
      }
      return newHistory;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch (error) {
      console.error('Failed to clear scan history from localStorage:', error);
    }
  }, []);

  return { history, addScanToHistory, clearHistory };
};
