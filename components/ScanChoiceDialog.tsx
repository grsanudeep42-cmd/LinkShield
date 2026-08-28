import React from 'react';
import { ScanIcon, BrowserIcon } from './Icons';

interface ScanChoiceDialogProps {
    url: string;
    onAnalyze: () => void;
    onOpenDirectly: () => void;
    onCancel: () => void;
}

export const ScanChoiceDialog: React.FC<ScanChoiceDialogProps> = ({
    url,
    onAnalyze,
    onOpenDirectly,
    onCancel
}) => {
    // Display a truncated version of the URL
    const displayUrl = url.length > 50 ? url.substring(0, 47) + '...' : url;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
            <div className="w-full max-w-md bg-slate-800 border-2 border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-popIn">
                {/* Header */}
                <div className="p-6 border-b border-slate-700">
                    <h3 className="text-xl font-bold text-white mb-2">How would you like to proceed?</h3>
                    <p className="text-slate-400 text-sm break-all font-mono bg-slate-900/50 p-2 rounded border border-slate-700/50">
                        {displayUrl}
                    </p>
                </div>

                {/* Options */}
                <div className="p-6 space-y-4">
                    <button
                        onClick={onAnalyze}
                        className="w-full flex items-center gap-4 p-4 bg-accent/10 hover:bg-accent/20 border-2 border-accent/30 rounded-xl transition-all group"
                    >
                        <div className="p-3 bg-accent/20 rounded-lg group-hover:scale-110 transition-transform">
                            <ScanIcon className="w-6 h-6 text-accent" />
                        </div>
                        <div className="text-left">
                            <div className="font-bold text-white uppercase tracking-wider text-sm">Recommended</div>
                            <div className="text-lg font-semibold text-white">Analyze with LinkShield</div>
                            <div className="text-sm text-slate-400">Security check for phishing & malware</div>
                        </div>
                    </button>

                    <button
                        onClick={onOpenDirectly}
                        className="w-full flex items-center gap-4 p-4 bg-slate-700/30 hover:bg-slate-700/50 border-2 border-slate-600 rounded-xl transition-all group"
                    >
                        <div className="p-3 bg-slate-700/50 rounded-lg group-hover:scale-110 transition-transform">
                            <BrowserIcon className="w-6 h-6 text-slate-300" />
                        </div>
                        <div className="text-left">
                            <div className="text-lg font-semibold text-white">Open Directly</div>
                            <div className="text-sm text-slate-400">Skip analysis and open in browser</div>
                        </div>
                    </button>
                </div>

                {/* Footer */}
                <div className="bg-slate-900/50 p-4 border-t border-slate-700 flex justify-end">
                    <button
                        onClick={onCancel}
                        className="px-6 py-2 text-slate-400 hover:text-white transition-colors"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};
