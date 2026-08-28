import React from 'react';
import { ScanResultItem, ScanStatus } from '../types';
import { ShieldCheckIcon, ExclamationTriangleIcon } from './Icons';

interface RecentScansProps {
  history: ScanResultItem[];
  onViewAll: () => void;
}

export const RecentScans: React.FC<RecentScansProps> = ({ history, onViewAll }) => {
  // Get the 2 most recent scans
  const recent = history.slice(0, 2);

  const getTimeAgo = (timestamp: string) => {
    const diff = Date.now() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    return new Date(timestamp).toLocaleDateString();
  };

  const truncateUrl = (url: string, maxLength: number = 26) => {
    try {
      const hostname = new URL(url).hostname;
      const path = url.split(hostname)[1] || '';
      if (url.length <= maxLength) return url;
      return `${hostname}${path.substring(0, maxLength - hostname.length)}...`;
    } catch {
      return url.length > maxLength ? `${url.substring(0, maxLength)}...` : url;
    }
  };

  return (
    <div className="w-full mt-4 flex flex-col gap-4 animate-slideUp">
      <div className="flex justify-between items-center px-1">
        <h3 className="text-[15px] font-bold text-white/90">Recent Scans</h3>
        <button
          onClick={onViewAll}
          className="text-[13px] font-semibold text-accent hover:opacity-80 transition-all"
        >
          View All
        </button>
      </div>

      {recent.length === 0 ? (
        <div className="w-full bg-panel border border-white/5 rounded-2xl p-6 text-center text-gray-500 text-sm italic">
          No recent scans yet
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {recent.map((scan) => (
            <div
              key={scan.id}
              className="w-full bg-panel border border-white/10 rounded-2xl p-4 flex items-center justify-between hover:border-white/20 transition-all group shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 flex items-center justify-center rounded-xl ${
                  scan.status === ScanStatus.SAFE ? 'bg-green-500/10 text-success' : 'bg-red-500/10 text-danger'
                }`}>
                  {scan.status === ScanStatus.SAFE ? (
                    <ShieldCheckIcon className="w-5 h-5" />
                  ) : (
                    <ExclamationTriangleIcon className="w-5 h-5" />
                  )}
                </div>
                <div className="flex flex-col">
                  <span className="text-[14px] font-semibold text-white truncate max-w-[150px] sm:max-w-[200px]">
                    {truncateUrl(scan.url)}
                  </span>
                  <span className="text-[11px] text-gray-500">
                    Scanned {getTimeAgo(scan.timestamp)}
                  </span>
                </div>
              </div>
              <div
                className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                  scan.status === ScanStatus.SAFE
                    ? 'bg-green-500/10 text-success border-green-500/20'
                    : 'bg-red-500/10 text-danger border-red-500/20'
                }`}
              >
                {scan.status === ScanStatus.SAFE ? 'Safe' : 'Dangerous'}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
