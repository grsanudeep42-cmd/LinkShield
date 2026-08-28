import React from 'react';
import { View } from '../types';
import { ShieldCheckIcon, HistoryIcon, BookmarkSquareIcon, LockClosedIcon, CogIcon } from './Icons';

interface BottomNavProps {
  currentView: View;
  setCurrentView: (view: View) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentView, setCurrentView }) => {
  const NavItem = ({ view, icon, label }: { view: View; icon: React.ReactNode; label: string }) => {
    const isActive = currentView === view;
    return (
      <button
        onClick={() => setCurrentView(view)}
        className={`flex flex-col items-center justify-center w-full py-3 transition-colors duration-300 ${
          isActive ? 'text-primary drop-shadow-[0_0_8px_rgba(59,130,246,0.8)]' : 'text-gray-500 hover:text-gray-300'
        }`}
      >
        <div className={`mb-1 transition-transform duration-300 ${isActive ? 'scale-110' : ''}`}>
          {icon}
        </div>
        <span className="text-[10px] font-medium tracking-wide">{label}</span>
      </button>
    );
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-[#060B19]/90 backdrop-blur-md border-t border-gray-800 z-40 pb-safe">
      <div className="flex items-center justify-around max-w-md mx-auto px-2">
        <NavItem view={View.SCANNER} icon={<ShieldCheckIcon className="w-6 h-6" />} label="Scan" />
        <NavItem view={View.HISTORY} icon={<HistoryIcon className="w-6 h-6" />} label="History" />
        <NavItem view={View.ALLOWLIST} icon={<BookmarkSquareIcon className="w-6 h-6" />} label="Allowlist" />
        <NavItem view={View.GAMING} icon={<LockClosedIcon className="w-6 h-6" />} label="Security Lab" />
        <NavItem view={View.SETTINGS} icon={<CogIcon className="w-6 h-6" />} label="Settings" />
      </div>
    </nav>
  );
};
