import React from 'react';
import { CheckCircleIcon, ShieldCheckIcon } from './Icons';

interface AllowlistRedirectMessageProps {
  url: string;
}

export const AllowlistRedirectMessage: React.FC<AllowlistRedirectMessageProps> = ({ url }) => {
  return (
    <div className="w-full p-6 rounded-lg shadow-2xl border-2 bg-green-500/10 border-green-500 text-green-400 animate-popIn">
      <div className="text-center">
        <div className="flex justify-center items-center gap-2 mb-4">
          <ShieldCheckIcon className="w-8 h-8 text-green-400" />
          <CheckCircleIcon className="w-8 h-8 text-green-400" />
        </div>
        <h3 className="text-xl font-bold mb-2">Trusted URL Detected</h3>
        <div className="bg-slate-800/50 p-4 rounded-md mb-4">
          <p className="font-mono break-all text-slate-300 text-sm">{url}</p>
        </div>
        <div className="space-y-2">
          <p className="text-green-400 font-semibold">
            ✅ This URL is on your allowlist
          </p>
          <p className="text-slate-300 text-sm">
            Skipping analysis and redirecting immediately for faster access...
          </p>
        </div>
      </div>
      
      {/* Loading indicator */}
      <div className="mt-4 flex justify-center">
        <div className="flex items-center gap-2 text-green-400">
          <div className="loading-spinner w-4 h-4 border-green-400 border-l-green-400"></div>
          <span className="text-sm font-medium">Redirecting...</span>
        </div>
      </div>
      
      {/* Progress bar */}
      <div className="mt-4">
        <div className="w-full bg-slate-700 rounded-full h-1">
          <div className="bg-gradient-to-r from-green-400 to-green-500 h-1 rounded-full animate-pulse" 
               style={{ width: '100%' }}></div>
        </div>
      </div>
    </div>
  );
};