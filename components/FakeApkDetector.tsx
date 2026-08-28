import React, { useState, useEffect } from 'react';
import { generateApkLevels, GameLevel, ApkScenario } from '../services/securityLabService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';
import { CubeIcon, ShieldCheckIcon, EyeIcon, XMarkIcon } from './Icons';

interface FakeApkDetectorProps {
  onBack: () => void;
}

export const FakeApkDetector: React.FC<FakeApkDetectorProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<GameLevel[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [stage, setStage] = useState<'playing' | 'feedback'>('playing');
  const [lastResult, setLastResult] = useState<boolean>(false);

  useEffect(() => {
    const generated = generateApkLevels(100);
    setLevels(generated);
    loadGameProgress('progress_apk_detector').then(data => {
      if (data) {
        setCurrentIndex(Math.max(0, data.level - 1));
        setScore(data.score || 0);
        setStreak(data.streak || 0);
      }
    });
  }, []);

  const level = levels[currentIndex];
  const scenario = level?.scenario as ApkScenario;

  const handleDecision = (isDangerous: boolean) => {
    if (stage !== 'playing' || !scenario) return;

    const correct = isDangerous === scenario.isFake;
    setLastResult(correct);
    if (correct) {
      setScore(s => s + 10 + (streak * 2));
      setStreak(s => s + 1);
    } else {
      setStreak(0);
    }
    setStage('feedback');
  };

  const nextLevel = () => {
    if (currentIndex < 99) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setStage('playing');
      saveGameProgress('progress_apk_detector', { level: nextIdx + 1, score, streak });
    }
  };

  if (!level || !scenario) return <div className="p-8 text-center text-white">Initializing Installer...</div>;

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-20 animate-fadeIn px-2 font-sans">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <button onClick={onBack} className="text-slate-400 hover:text-white flex items-center gap-2 transition-colors">
          <span className="text-xl">←</span> HUB
        </button>
        <div className="flex gap-4">
          <div className="text-right">
            <p className="text-[10px] text-slate-500 font-bold tracking-widest uppercase">SCORE</p>
            <p className="text-xl font-black text-white">{score}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-500 font-bold tracking-widest uppercase">STREAK</p>
            <p className="text-xl font-black text-indigo-400">{streak}🔥</p>
          </div>
        </div>
      </div>

      {/* App Install Screen Simulator */}
      <div className="bg-[#121212] border-2 border-indigo-500/30 rounded-[3rem] overflow-hidden shadow-2xl mb-6 relative min-h-[650px] flex flex-col">
        <div className="p-8 pb-4 flex flex-col flex-1">
          {/* Top Branding Area */}
          <div className="flex flex-col items-center mb-10 text-center animate-slideUp">
            <div className="w-24 h-24 bg-indigo-500/20 rounded-3xl mb-4 flex items-center justify-center border border-indigo-500/30 shadow-lg group">
               <CubeIcon className="w-12 h-12 text-indigo-400 group-hover:scale-110 transition-transform" />
            </div>
            <h2 className="text-2xl font-black text-white">{scenario.appTitle}</h2>
            <p className="text-indigo-400 text-sm font-bold mt-1 uppercase tracking-widest">{scenario.developer}</p>
          </div>

          {/* Stats Bar */}
          <div className="bg-white/5 rounded-3xl p-6 mb-10 grid grid-cols-3 gap-2 border border-white/5">
            <div className="text-center border-r border-white/10">
               <p className="text-white font-black text-lg">{scenario.rating}★</p>
               <p className="text-slate-500 text-[10px] uppercase font-bold tracking-widest">Rating</p>
            </div>
            <div className="text-center border-r border-white/10">
               <p className="text-white font-black text-lg">{scenario.downloads}</p>
               <p className="text-slate-500 text-[10px] uppercase font-bold tracking-widest">Downloads</p>
            </div>
            <div className="text-center">
               <p className="text-white font-black text-lg">PEGI 3</p>
               <p className="text-slate-500 text-[10px] uppercase font-bold tracking-widest">Age</p>
            </div>
          </div>

          {/* Description & Warnings */}
          <div className="flex-1 overflow-y-auto px-2">
            <h3 className="text-white font-bold mb-3 uppercase text-xs tracking-widest text-slate-500">About this application</h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-8">{scenario.description}</p>
            
            {scenario.warnings.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-danger font-black mb-1 uppercase text-xs tracking-widest flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-danger animate-pulse"></div>
                  Security Warnings Detected
                </h3>
                {scenario.warnings.map(w => (
                  <div key={w} className="bg-danger/10 border border-danger/30 rounded-2xl p-4 flex items-center gap-3">
                    <EyeIcon className="w-5 h-5 text-danger shrink-0" />
                    <span className="text-danger font-bold text-xs">{w}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Buttons - Floating Style */}
        <div className="p-10 bg-gradient-to-t from-black via-black/90 to-transparent border-t border-white/5">
          {stage === 'playing' ? (
            <div className="flex gap-4">
               <button 
                onClick={() => handleDecision(true)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-black py-4 rounded-3xl transition-all uppercase tracking-widest shadow-xl border border-white/10"
               >
                 ABORT
               </button>
               <button 
                onClick={() => handleDecision(false)}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-black py-4 rounded-3xl transition-all uppercase tracking-widest shadow-[0_0_20px_rgba(99,102,241,0.4)]"
               >
                 INSTALL
               </button>
            </div>
          ) : (
            <div className="animate-fadeIn w-full">
              <div className={`text-3xl font-black mb-6 text-center ${lastResult ? 'text-success' : 'text-danger'}`}>
                {lastResult ? '✓ SYSTEM PROTECTED' : '✗ SYSTEM INFECTED'}
              </div>
              <div className="bg-indigo-500/5 p-6 rounded-3xl border border-white/10 mb-8 max-w-xl mx-auto">
                 <p className="text-indigo-400 text-[10px] font-black tracking-widest uppercase mb-2">&gt; PKG_ANALYSIS_LOG</p>
                 <p className="text-slate-400 text-sm leading-relaxed">{level.explanation}</p>
              </div>
              <button 
                onClick={nextLevel}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black py-5 rounded-3xl transition-all transform hover:scale-105 active:scale-95 shadow-2xl uppercase tracking-widest"
              >
                PROCEED_NEXT_CASE
              </button>
            </div>
          )}
        </div>
      </div>
      
      <p className="text-slate-500 text-center text-xs font-bold uppercase tracking-[0.2em] mt-4 opacity-50">
        MISSION: ANALYZE DOWNLOAD STATS AND DEVELOPER METADATA CAREFULLY.
      </p>
    </div>
  );
};
