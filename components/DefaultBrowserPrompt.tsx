import React from 'react';
import { ShieldCheckIcon } from './Icons';

interface DefaultBrowserPromptProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export const DefaultBrowserPrompt: React.FC<DefaultBrowserPromptProps> = ({ onConfirm, onCancel }) => {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm px-5 animate-fadeIn">
      <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-950/70 shadow-[0_20px_60px_rgba(0,0,0,0.6)] p-6 sm:p-7 backdrop-blur-xl animate-popIn">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/30 to-violet-500/30 border border-cyan-400/30">
          <ShieldCheckIcon className="w-7 h-7 text-cyan-300" />
        </div>

        <h3 className="text-center text-xl font-bold text-white">
          Set LinkShield as Default Browser
        </h3>
        <p className="mt-2 text-center text-sm text-slate-300">
          Automatically scan and protect every link you open
        </p>

        <div className="mt-6 space-y-3">
          <button
            onClick={onConfirm}
            className="w-full rounded-xl py-3.5 font-semibold text-white bg-gradient-to-r from-blue-500 to-violet-500 shadow-[0_0_24px_rgba(99,102,241,0.55)] transition-transform hover:scale-[1.01] active:scale-[0.99]"
          >
            Set as Default
          </button>
          <button
            onClick={onCancel}
            className="w-full py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
