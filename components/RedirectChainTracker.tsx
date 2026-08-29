import React, { useState, useEffect, useRef } from 'react';
import { generateRedirectLevels, GameLevel, RedirectScenario } from '../services/securityLabService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';
import { ArrowPathIcon, ShieldCheckIcon, EyeIcon, XMarkIcon } from './Icons';

interface RedirectChainTrackerProps {
  onBack: () => void;
}

export const RedirectChainTracker: React.FC<RedirectChainTrackerProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<GameLevel[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [stage, setStage] = useState<'playing' | 'scanning' | 'feedback'>('playing');
  const [lastResult, setLastResult] = useState<boolean>(false);
  const [activeHopIndex, setActiveHopIndex] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const generated = generateRedirectLevels(100);
    setLevels(generated);
    loadGameProgress('progress_redirect_tracker').then(data => {
      if (data) {
        setCurrentIndex(Math.max(0, data.level - 1));
        setScore(data.score || 0);
        setStreak(data.streak || 0);
      }
    });

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const level = levels[currentIndex];
  const scenario = level?.scenario as RedirectScenario;

  const startScan = (userSaysDangerous: boolean) => {
    if (stage !== 'playing') return;
    setStage('scanning');
    setActiveHopIndex(0);
    
    // Simulate scan
    const totalHops = scenario.hops.length;
    let currentHop = 0;
    timerRef.current = setInterval(() => {
      currentHop++;
      setActiveHopIndex(currentHop);
      if (currentHop >= totalHops) {
        if (timerRef.current) clearInterval(timerRef.current);
        setTimeout(() => {
          const correct = userSaysDangerous === scenario.isDangerous;
          setLastResult(correct);
          if (correct) {
            setScore(s => s + 10 + (streak * 2));
            setStreak(s => s + 1);
          } else {
            setStreak(0);
          }
          setStage('feedback');
        }, 800);
      }
    }, 1200);
  };

  const nextLevel = () => {
    if (currentIndex < 99) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setStage('playing');
      setActiveHopIndex(0);
      saveGameProgress('progress_redirect_tracker', { level: nextIdx + 1, score, streak });
    }
  };

  if (!level) return <div className="p-8 text-center text-white font-mono">Initializing Hops...</div>;

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-20 animate-fadeIn px-2 font-mono">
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
            <p className="text-xl font-black text-purple-400">{streak}🔥</p>
          </div>
        </div>
      </div>

      {/* Terminal View */}
      <div className="bg-slate-900 border border-purple-500/30 rounded-3xl overflow-hidden shadow-2xl mb-6">
        <div className="bg-slate-800/80 p-4 border-b border-purple-500/20 flex justify-between items-center">
          <div className="flex items-center gap-2 text-purple-400 font-bold text-sm tracking-widest uppercase">
            <ArrowPathIcon className="w-5 h-5 animate-spin-slow" />
            REDIRECT TRACKER V1.0
          </div>
          <div className="text-[10px] text-slate-500 font-mono">LVL_{level.level} / DEF_HGH</div>
        </div>

        <div className="p-8 min-h-[400px] bg-black/40 relative overflow-y-auto max-h-[60vh] custom-scrollbar">
          {/* Main Info */}
          {stage === 'playing' && (
            <div className="mb-8 p-4 border border-purple-500/20 bg-purple-500/5 rounded-xl">
              <p className="text-purple-300 text-sm mb-2">&gt; SCENARIO_{currentIndex+1}: {level.description}</p>
              <p className="text-slate-500 text-xs tracking-tighter">&gt; INITIAL_URL: {scenario.hops[0].url}</p>
            </div>
          )}

          {/* Hops Visualization */}
          <div className="flex flex-col gap-4">
            {scenario.hops.map((hop, idx) => {
              const isVisible = stage !== 'playing' ? idx <= activeHopIndex : idx === 0;
              if (!isVisible) return null;

              return (
                <div key={idx} className={`animate-fadeIn border-l-2 pl-4 py-2 flex flex-col gap-1 ${
                  hop.status === 'suspicious' ? 'border-danger/50 bg-danger/5' : 
                  hop.status === 'hidden' ? 'border-purple-500/50 bg-purple-500/5' : 
                  'border-success/50 bg-success/5'
                }`} style={{ animationDelay: `${idx * 0.2}s` }}>
                  <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest mb-1">
                    <span className={hop.status === 'safe' ? 'text-success' : 'text-danger'}>
                      HOP_{idx+1}: {hop.status.toUpperCase()}
                    </span>
                    <span className="text-slate-500">DELAY: {hop.delay}MS</span>
                  </div>
                  <div className="text-white text-sm break-all font-mono">
                    {idx > 0 && "↳ "}{hop.url}
                  </div>
                </div>
              );
            })}

            {/* Final Target */}
            {(stage === 'feedback' || (stage === 'scanning' && activeHopIndex >= scenario.hops.length)) && (
              <div className="animate-fadeIn mt-6 p-6 border border-white/10 bg-slate-800/80 rounded-2xl">
                <div className="text-[10px] font-bold text-slate-500 mb-2 uppercase tracking-widest">FINAL_DESTINATION</div>
                <div className={`text-xl font-black break-all ${scenario.isDangerous ? 'text-danger' : 'text-success'}`}>
                  {scenario.finalTarget}
                </div>
              </div>
            )}
          </div>

          {/* Feedback Overlay */}
          {stage === 'feedback' && (
            <div className="absolute inset-0 bg-slate-900/95 p-10 flex flex-col items-center justify-center text-center animate-fadeIn z-10">
              <div className={`text-3xl font-black mb-6 ${lastResult ? 'text-success' : 'text-danger'}`}>
                {lastResult ? 'INTEGRITY_VERIFIED' : 'INTEGRITY_COMPROMISED'}
              </div>
              <div className="bg-black/50 p-6 rounded-2xl border border-white/5 mb-8 text-left w-full max-w-lg">
                <p className="text-slate-400 text-sm leading-relaxed">&gt; REALITY: {scenario.isDangerous ? 'MALICIOUS_REDIRECT' : 'SAFE_PATH'}</p>
                <p className="text-white text-sm mt-3 leading-relaxed">{level.explanation}</p>
              </div>
              <button 
                onClick={nextLevel}
                className="bg-purple-600 hover:bg-purple-500 text-white font-bold py-4 px-16 rounded-2xl shadow-[0_0_20px_rgba(147,51,234,0.4)] transition-all transform hover:scale-105 uppercase tracking-widest"
              >
                PROCEED_NEXT
              </button>
            </div>
          )}
        </div>

        {/* Console Input Bar */}
        {stage === 'playing' && (
          <div className="bg-slate-800 p-8 border-t border-purple-500/20">
            <p className="text-slate-400 text-xs mb-6 text-center italic">Analyze the chain above and the final destination patterns. Is this path dangerous?</p>
            <div className="flex gap-4">
              <button 
                onClick={() => startScan(false)}
                className="flex-1 bg-success/10 hover:bg-success/20 border border-success/30 hover:border-success text-success font-black py-4 rounded-xl flex items-center justify-center gap-3 transition-all tracking-widest"
              >
                <ShieldCheckIcon className="w-5 h-5" />
                APPROVE
              </button>
              <button 
                onClick={() => startScan(true)}
                className="flex-1 bg-danger/10 hover:bg-danger/20 border border-danger/30 hover:border-danger text-danger font-black py-4 rounded-xl flex items-center justify-center gap-3 transition-all tracking-widest"
              >
                <EyeIcon className="w-5 h-5" />
                DANGEROUS
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
