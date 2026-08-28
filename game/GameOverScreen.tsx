import React from 'react';
import { ShieldCheckIcon } from '../components/Icons';

interface GameOverScreenProps {
    score: number;
    streak: number;
    onRestart: () => void;
    onBack: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({ score, streak, onRestart, onBack }) => {
    return (
        <div className="flex flex-col items-center justify-center w-full h-full min-h-[60vh] p-4 animate-fade-in mt-10">

            <div className="bg-slate-800 rounded-2xl p-8 border-2 border-slate-600 shadow-2xl max-w-md w-full text-center relative overflow-hidden">
                {/* Glow effect */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-accent/20 rounded-full blur-3xl"></div>

                <ShieldCheckIcon className="w-20 h-20 text-accent mx-auto mb-6 relative z-10" />

                <h2 className="text-4xl font-black text-white mb-2 relative z-10 tracking-tight">GAME OVER</h2>
                <p className="text-slate-400 mb-8 font-medium">Cyber Analyst Training Complete</p>

                <div className="space-y-4 mb-10 text-left">
                    <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                        <span className="text-slate-400 font-bold uppercase tracking-wider text-sm">Final Score</span>
                        <span className="text-3xl font-black text-white">{score.toLocaleString()}</span>
                    </div>
                    <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                        <span className="text-slate-400 font-bold uppercase tracking-wider text-sm">Best Streak</span>
                        <span className="text-2xl font-bold text-orange-400">{streak}x 🔥</span>
                    </div>
                </div>

                <button
                    onClick={onRestart}
                    className="w-full bg-accent hover:bg-accent/90 text-white font-bold py-4 px-6 rounded-xl transition-all shadow-lg active:scale-95 text-xl flex items-center justify-center gap-2 mb-4"
                >
                    PLAY AGAIN
                </button>
                <button
                    onClick={onBack}
                    className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-4 px-6 rounded-xl transition-all shadow-lg active:scale-95 text-xl flex items-center justify-center gap-2"
                >
                    RETURN TO HUB
                </button>
            </div>

        </div>
    );
};

// Last modified for hackathon submission: 2026-02-28

// Modified for Hackathon: 2026-02-28
