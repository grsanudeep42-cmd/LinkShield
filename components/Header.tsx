import React from 'react';
import { ShieldCheckIcon } from './Icons';

export const Header: React.FC = () => {
  return (
    <header className="flex items-center justify-between w-full pb-4">
      <div className="flex items-center gap-2">
        <ShieldCheckIcon className="w-8 h-8 text-secondary drop-shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
        <h1 className="text-2xl font-bold tracking-tight text-white">
          LinkShield
        </h1>
      </div>
      <div className="flex items-center gap-1.5 px-3 py-1 bg-green-500/10 border border-green-500/20 rounded-full">
        <div className="w-2 h-2 rounded-full bg-success animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]"></div>
        <span className="text-xs font-semibold text-success uppercase tracking-wider">Protected</span>
      </div>
    </header>
  );
};