import React, { useState } from 'react';
import { ScanIcon, CameraIcon } from './Icons';

interface UrlInputFormProps {
  onScan: (url: string) => void;
  isLoading: boolean;
  resetTrigger?: number;
  onQRScan?: (url: string) => void;
  onQRScanStateChange?: (isScanning: boolean) => void;
  onQRStopFunctionReady?: (stopFn: () => Promise<void>) => void;
  isQRScannerActive?: boolean;
}

// Dynamic import to prevent crash if native plugin is missing/incompatible
const QRScannerButton = React.lazy(() => import('./QRScannerButton')
  .then(module => ({ default: module.QRScannerButton })));

export const UrlInputForm: React.FC<UrlInputFormProps> = ({ 
  onScan, 
  isLoading,
  resetTrigger = 0,
  onQRScan,
  onQRScanStateChange,
  onQRStopFunctionReady,
  isQRScannerActive = false
}) => {
  const [url, setUrl] = useState('');

  React.useEffect(() => {
    setUrl('');
  }, [resetTrigger]);

  /**
   * Checks the URL, and if it's missing a protocol, prepends 'https://'.
   * It updates the state and returns the formatted URL.
   * @param value The URL string to format.
   * @returns The formatted URL string.
   */
  const formatAndSetUrl = (value: string): string => {
    const trimmedUrl = value.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      const formattedUrl = `https://${trimmedUrl}`;
      setUrl(formattedUrl);
      return formattedUrl;
    }
    // Also update state if user adds/removes spaces from an already valid URL
    if (trimmedUrl !== value) {
        setUrl(trimmedUrl);
    }
    return trimmedUrl;
  };

  const handleBlur = () => {
    formatAndSetUrl(url);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Format on submit as well to catch cases where user presses Enter without blurring
    const finalUrl = formatAndSetUrl(url);
    if (finalUrl && !isLoading) {
      onScan(finalUrl);
    }
  };

  return (
    <div className="w-full flex justify-center items-center flex-col animate-slideUp px-2">
      <h2 className="text-sm font-medium text-gray-400 mb-4 tracking-wide text-center">Enter a URL to Analyze</h2>
      <form onSubmit={handleSubmit} className="w-full flex flex-col gap-5 relative">
        {/* Input field */}
        <div className="flex-grow relative">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={handleBlur}
            placeholder="https://example.com"
            className="w-full bg-panel border border-white/10 rounded-2xl px-5 py-4 pr-12 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-300 text-white shadow-inner"
            disabled={isLoading}
          />
          {/* Camera icon button inside input field */}
          {onQRScan && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2 z-10">
              <React.Suspense fallback={
                <button 
                  type="button" 
                  disabled 
                  className="p-2 rounded-md opacity-50"
                >
                  <CameraIcon className="w-6 h-6 text-white" />
                </button>
              }>
                <QRScannerButton 
                  onScan={onQRScan} 
                  disabled={isLoading}
                  onScanStateChange={onQRScanStateChange}
                  onStopFunctionReady={onQRStopFunctionReady}
                  compact={true}
                />
              </React.Suspense>
            </div>
          )}
        </div>
        <button
          type="submit"
          disabled={isLoading || !url.trim()}
          className="w-full flex items-center justify-center gap-3 px-6 py-4 font-semibold text-[17px] text-white bg-gradient-to-r from-primary to-accent rounded-2xl shadow-[0_0_15px_rgba(108,92,231,0.5)] outline-none
                     transition-transform duration-300 hover:scale-[1.02] active:scale-95
                     disabled:opacity-50 disabled:scale-100 disabled:from-gray-700 disabled:to-gray-800 disabled:shadow-none"
        >
          <ScanIcon className="w-6 h-6" />
          <span>{isLoading ? 'Scanning...' : 'Scan Link'}</span>
        </button>
      </form>

      {/* Feature icons */}
      <div className="flex items-center justify-center gap-8 mt-10 w-full mb-4">
        <div className="flex flex-col items-center flex-1 max-w-[100px]">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-panel border border-white/5 text-accent shadow-md mb-2">
            <ScanIcon className="w-6 h-6" />
          </div>
          <span className="text-[10px] text-center font-medium text-gray-400">AI Powered Threat Detection</span>
        </div>
        <div className="flex flex-col items-center flex-1 max-w-[100px]">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-panel border border-white/5 text-success shadow-md mb-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4"></path></svg>
          </div>
          <span className="text-[10px] text-center font-medium text-gray-400">Real-time Protection</span>
        </div>
        <div className="flex flex-col items-center flex-1 max-w-[100px]">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-panel border border-white/5 text-primary shadow-md mb-2">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
          </div>
          <span className="text-[10px] text-center font-medium text-gray-400">Privacy Focused</span>
        </div>
      </div>
    </div>
  );
};