import React, { useState } from 'react';
import { BookmarkSquareIcon, TrashIcon } from './Icons';

interface AllowlistViewProps {
  allowlist: string[];
  addUrl: (url: string) => void;
  removeUrl: (url: string) => void;
  clearAll: () => void;
}

const ConfirmationDialog: React.FC<{
  urlToConfirm: string | 'ALL_URLS';
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ urlToConfirm, onConfirm, onCancel }) => (
  <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 animate-popIn px-4">
    <div className="bg-panel rounded-2xl p-6 shadow-2xl border border-white/10 max-w-sm w-full mx-4">
      <h3 className="text-xl font-bold text-white mb-2">Confirm Action</h3>
      <p className="mb-6 text-sm text-gray-300">
        {urlToConfirm === 'ALL_URLS' ? (
          'Are you sure you want to remove all URLs from the allowlist? This action cannot be undone.'
        ) : (
          <>
            Are you sure you want to remove{' '}
            <strong className="font-mono text-accent break-all">{urlToConfirm}</strong> from the allowlist?
          </>
        )}
      </p>
      <div className="flex justify-end gap-3">
        <button
          onClick={onCancel}
          className="flex-1 py-3 font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-all transform active:scale-95 border border-white/5"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className="flex-1 py-3 font-semibold text-white bg-danger hover:bg-red-500 rounded-xl transition-all transform active:scale-95 shadow-[0_0_15px_rgba(239,68,68,0.3)]"
        >
          Confirm
        </button>
      </div>
    </div>
  </div>
);

export const AllowlistView: React.FC<AllowlistViewProps> = ({ allowlist, addUrl, removeUrl, clearAll }) => {
  const [newUrl, setNewUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [urlToConfirm, setUrlToConfirm] = useState<string | 'ALL_URLS' | null>(null);

  // Normalize URL for allowlist (removes trailing slashes, normalizes protocol)
  const normalizeUrl = (url: string): string => {
    try {
      const urlObj = new URL(url);
      // Normalize: remove trailing slash from pathname
      let normalizedPath = urlObj.pathname.replace(/\/+$/, '') || '/';
      // Remove trailing slash only if it's not the root path
      if (normalizedPath !== '/' && normalizedPath.endsWith('/')) {
        normalizedPath = normalizedPath.slice(0, -1);
      }
      // Always use https for storage (http and https are treated the same)
      const normalized = `https://${urlObj.hostname}${normalizedPath}${urlObj.search}${urlObj.hash}`;
      return normalized;
    } catch {
      // If URL parsing fails, return as-is but remove trailing slash
      return url.replace(/\/+$/, '');
    }
  };

  const handleAddSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (newUrl.trim()) {
      let urlToAdd = newUrl.trim();
      if (!urlToAdd.startsWith('http://') && !urlToAdd.startsWith('https://')) {
        urlToAdd = `https://${urlToAdd}`;
      }
      try {
        // Simple validation to ensure it's a parseable URL
        new URL(urlToAdd);
        // Normalize URL before checking and adding
        const normalizedUrl = normalizeUrl(urlToAdd);
        
        // Check if normalized URL already exists in allowlist
        const isDuplicate = allowlist.some(allowedUrl => {
          const normalizedAllowed = normalizeUrl(allowedUrl);
          return normalizedAllowed === normalizedUrl;
        });
        
        if (isDuplicate) {
            setError('This URL is already in the allowlist.');
            return;
        }
        addUrl(normalizedUrl);
        setNewUrl('');
      } catch {
        setError('Please enter a valid URL format.');
      }
    }
  };
  
  const handleConfirm = () => {
    if (!urlToConfirm) return;
    
    if (urlToConfirm === 'ALL_URLS') {
      clearAll();
    } else {
      removeUrl(urlToConfirm);
    }
    setUrlToConfirm(null);
  };

  const handleCancel = () => {
    setUrlToConfirm(null);
  };

  return (
    <>
      <div className="w-full flex justify-center items-center flex-col animate-slideUp px-2">
        <div className="w-full bg-panel p-6 rounded-[24px] shadow-lg border border-white/5 flex flex-col gap-6 mb-4">
          <div>
            <h2 className="text-xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">Manage Allowlist</h2>
            <form onSubmit={handleAddSubmit} className="flex flex-col gap-3">
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="e.g., trusted-website.com"
                className="w-full bg-slate-900 border border-white/10 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all duration-300 text-white shadow-inner text-sm"
              />
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 px-6 py-4 font-bold text-white bg-gradient-to-r from-primary to-accent rounded-2xl shadow-[0_0_15px_rgba(108,92,231,0.5)] outline-none
                           transition-transform duration-300 hover:scale-[1.02] active:scale-95
                           disabled:opacity-50 disabled:scale-100 disabled:from-gray-700 disabled:to-gray-800 disabled:shadow-none"
                disabled={!newUrl.trim()}
              >
                <BookmarkSquareIcon className="w-5 h-5" />
                <span>Add to Allowlist</span>
              </button>
            </form>
            {error && <p className="text-danger text-xs font-semibold mt-3 text-center bg-danger/10 border border-danger/20 rounded-md p-2">{error}</p>}
          </div>
        </div>

        <div className="w-full bg-panel p-6 rounded-[24px] shadow-lg border border-white/5 flex flex-col gap-4">
          <div className="flex justify-between items-center border-b border-white/5 pb-3">
            <h3 className="text-sm font-semibold text-gray-400 tracking-wider uppercase">Allowed URLs</h3>
            {allowlist.length > 0 && (
                 <button
                    onClick={() => setUrlToConfirm('ALL_URLS')}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-danger rounded-lg bg-danger/10 hover:bg-danger/20 transition-all transform active:scale-95 border border-danger/20"
                 >
                    <TrashIcon className="w-3 h-3" />
                    <span>Clear All</span>
                 </button>
            )}
          </div>

          {allowlist.length === 0 ? (
            <div className="text-center py-10 flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4 border border-white/5 shadow-inner">
                 <BookmarkSquareIcon className="w-8 h-8 text-gray-500" />
              </div>
              <p className="text-gray-300 font-medium mb-1">Your allowlist is empty.</p>
              <p className="text-xs text-gray-500">Add trusted URLs to bypass scanning.</p>
            </div>
          ) : (
            <ul className="space-y-3 max-h-[40vh] overflow-y-auto custom-scrollbar pr-2 pb-2">
              {allowlist.map((url) => (
                <li
                  key={url}
                  className="bg-slate-800/40 p-3 rounded-xl border border-white/5 flex justify-between items-center gap-4 transition-colors hover:bg-slate-800/80 group"
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex flex-shrink-0 items-center justify-center text-primary font-bold text-xs uppercase shadow-[0_0_10px_rgba(108,92,231,0.2)]">
                      {url.replace(/^https?:\/\//, '').substring(0, 1)}
                    </div>
                    <p className="font-mono text-sm text-slate-300 truncate">{url}</p>
                  </div>
                  <button
                    onClick={() => setUrlToConfirm(url)}
                    aria-label={`Remove ${url} from allowlist`}
                    className="p-2.5 text-gray-400 rounded-xl hover:bg-danger hover:text-white hover:shadow-[0_0_10px_rgba(239,68,68,0.5)] transition-all transform active:scale-95 flex-shrink-0"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      
      {urlToConfirm && (
        <ConfirmationDialog urlToConfirm={urlToConfirm} onConfirm={handleConfirm} onCancel={handleCancel} />
      )}
    </>
  );
};