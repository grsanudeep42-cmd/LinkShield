import React, { useState, useEffect } from 'react';
import { generateUrlAnalyzerLevels, GameLevel, UrlAnalyzerScenario } from '../services/securityLabService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';
import { triggerSuccessHaptic, triggerErrorHaptic, triggerSelectionHaptic } from '../services/hapticService';
import { BrowserIcon, ShieldCheckIcon, EyeIcon } from './Icons';

interface MaliciousUrlAnalyzerProps {
  onBack: () => void;
}

export const MaliciousUrlAnalyzer: React.FC<MaliciousUrlAnalyzerProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<GameLevel[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [stage, setStage] = useState<'playing' | 'feedback'>('playing');
  const [lastResult, setLastResult] = useState<boolean>(false);

  useEffect(() => {
    // Session-based randomness ensures fresh scenarios every time the game starts
    const sessionSeed = Math.floor(Math.random() * 99999);
    const generated = generateUrlAnalyzerLevels(100, sessionSeed);
    setLevels(generated);
    loadGameProgress('progress_url_analyzer').then(data => {
      if (data) {
        setCurrentIndex(Math.max(0, data.level - 1));
        setScore(data.score || 0);
        setStreak(data.streak || 0);
      }
    });
  }, []);

  const level = levels[currentIndex];
  const scenario = level?.scenario as UrlAnalyzerScenario;

  const handleDecision = (isMalicious: boolean) => {
    if (stage !== 'playing' || isScanning || !scenario) return;
    
    setIsScanning(true);
    triggerSelectionHaptic();

    // Simulate analysis time for immersion
    setTimeout(() => {
      const correct = isMalicious === scenario.isMalicious;
      setLastResult(correct);
      if (correct) {
        setScore(s => s + 10 + (streak * 2));
        setStreak(s => s + 1);
        triggerSuccessHaptic();
      } else {
        setStreak(0);
        triggerErrorHaptic();
      }
      setIsScanning(false);
      setStage('feedback');
    }, 1500);
  };

  const nextLevel = () => {
    if (currentIndex < 99) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setStage('playing');
      saveGameProgress('progress_url_analyzer', { level: nextIdx + 1, score, streak });
    }
  };

  if (!level || !scenario) return <div className="p-8 text-center text-white">Initializing Engine...</div>;

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-20 animate-fadeIn px-4">
      {/* Premium Header */}
      <div className="flex justify-between items-center mb-8 bg-white/5 backdrop-blur-xl p-4 rounded-2xl border border-white/10 shadow-xl">
        <button onClick={onBack} className="bg-white/10 hover:bg-white/20 p-2 rounded-xl text-slate-300 transition-all flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
           <span>←</span> HUB
        </button>
        <div className="flex gap-6">
          <div className="text-center">
            <p className="text-[9px] text-slate-500 font-black tracking-widest uppercase mb-1">XP_SCORE</p>
            <p className="text-xl font-black text-white leading-none">{score}</p>
          </div>
          <div className="w-[1px] h-8 bg-white/10"></div>
          <div className="text-center">
            <p className="text-[9px] text-slate-500 font-black tracking-widest uppercase mb-1">STREAK</p>
            <p className="text-xl font-black text-primary leading-none">{streak}🔥</p>
          </div>
        </div>
      </div>

      {/* Lab Console Wrapper */}
      <div className="relative group">
        <div className="absolute -inset-0.5 bg-gradient-to-r from-primary/20 to-accent/20 rounded-[2.5rem] blur opacity-50 group-hover:opacity-75 transition duration-1000"></div>
        
        <div className="relative bg-[#0f172a] rounded-[2.5rem] overflow-hidden shadow-2xl border border-white/10 flex flex-col">
          {/* Virtual Browser Header */}
          <div className="bg-[#1e293b] p-4 flex flex-col gap-4 border-b border-white/5 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-[#ff5f56]"></div>
                <div className="w-3 h-3 rounded-full bg-[#ffbd2e]"></div>
                <div className="w-3 h-3 rounded-full bg-[#27c93f]"></div>
              </div>
              <div className="flex items-center gap-2 bg-white/5 px-3 py-1 rounded-full">
                <div className="w-2 h-2 rounded-full bg-success animate-pulse"></div>
                <span className="text-[10px] text-success font-black uppercase tracking-tighter">Secure_Tunnel_Active</span>
              </div>
            </div>
            
            <div className="flex items-center gap-3 bg-[#0f172a] rounded-xl px-4 py-3 border border-white/10 shadow-inner group-hover:border-primary/30 transition-colors">
              <div className="p-2 bg-white/5 rounded-lg border border-white/10">
                <BrowserIcon className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest mb-0.5">Destination URL</p>
                <div className="text-slate-200 text-sm font-mono truncate tracking-tight selection:bg-primary/30">
                  {scenario.url}
                </div>
              </div>
            </div>
          </div>

          {/* Inspection Viewport */}
          <div className="flex-1 min-h-[350px] relative flex flex-col items-center justify-center p-8 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-slate-800/20 via-slate-900 to-slate-950">
            {stage === 'playing' ? (
              <div className="flex flex-col items-center text-center">
                {isScanning ? (
                  <div className="flex flex-col items-center animate-fadeIn">
                    <div className="relative w-32 h-32 mb-8">
                       <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
                       <div className="absolute inset-0 border-4 border-t-primary rounded-full animate-spin"></div>
                       <div className="absolute inset-4 bg-primary/10 rounded-full flex items-center justify-center">
                          <EyeIcon className="w-8 h-8 text-primary animate-pulse" />
                       </div>
                    </div>
                    <h3 className="text-xl font-black text-white uppercase tracking-[0.2em] mb-2">Analyzing Request</h3>
                    <div className="flex gap-1">
                       <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce delay-75"></div>
                       <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce delay-150"></div>
                       <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce delay-300"></div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="p-6 bg-white/5 rounded-[2rem] border border-white/10 mb-8 shadow-2xl backdrop-blur-md hover:bg-white/10 transition-colors cursor-default">
                      <div className="w-16 h-16 bg-gradient-to-br from-primary to-accent rounded-2xl flex items-center justify-center mb-6 mx-auto shadow-lg shadow-primary/20">
                        <BrowserIcon className="w-8 h-8 text-white" />
                      </div>
                      <h3 className="text-xl font-bold text-white mb-2">Lab Mission: 0{currentIndex + 1}</h3>
                      <p className="text-slate-400 text-xs tracking-wider uppercase font-black opacity-60">Level Difficulty: {level.difficulty}</p>
                    </div>
                    <p className="text-slate-400 text-sm max-w-xs leading-relaxed animate-pulse">
                      Examine the domain name and protocol in the address bar carefully...
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center text-center animate-fadeIn w-full max-w-xl">
                 <div className={`text-6xl font-black mb-8 italic tracking-tighter ${lastResult ? 'text-success drop-shadow-[0_0_15px_rgba(34,197,94,0.3)]' : 'text-danger drop-shadow-[0_0_15px_rgba(239,68,68,0.3)]'}`}>
                  {lastResult ? 'SUCCESS' : 'DANGER'}
                </div>
                
                <div className="w-full bg-slate-900/60 rounded-3xl p-8 border border-white/10 backdrop-blur-xl mb-10 shadow-2xl text-left relative overflow-hidden">
                  <div className={`absolute top-0 right-0 px-4 py-1 rounded-bl-xl text-[9px] font-black uppercase ${scenario.isMalicious ? 'bg-danger text-white' : 'bg-success text-white'}`}>
                    REALITY: {scenario.isMalicious ? 'DETECTED MALICIOUS' : 'VERIFIED SAFE'}
                  </div>
                  
                  <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest mb-3">Intelligence Report</h4>
                  <p className="text-slate-200 text-base leading-relaxed mb-6">{level.explanation}</p>
                  
                  {scenario.tricks.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {scenario.tricks.map(t => (
                        <span key={t} className="bg-danger/20 text-danger border border-danger/30 text-[9px] font-black px-3 py-1.5 rounded-lg uppercase tracking-wider">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <button 
                  onClick={nextLevel}
                  className="group relative w-full"
                >
                  <div className="absolute -inset-0.5 bg-primary blur opacity-30 group-hover:opacity-60 transition"></div>
                  <div className="relative bg-primary hover:bg-accent text-white font-black py-5 rounded-2xl transition-all uppercase tracking-[0.3em] text-sm">
                    Initiate Next Scan
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Action Bar */}
          {stage === 'playing' && !isScanning && (
            <div className="p-8 bg-[#0f172a] border-t border-white/5 grid grid-cols-2 gap-6">
              <button 
                onClick={() => handleDecision(false)}
                className="group relative"
              >
                <div className="absolute inset-0 bg-success/10 blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className="relative bg-slate-800/50 hover:bg-success/10 border border-white/5 hover:border-success/40 text-slate-300 hover:text-success font-black py-5 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all">
                  <ShieldCheckIcon className="w-6 h-6 transition-transform group-hover:scale-125" />
                  <span className="text-[10px] uppercase tracking-[0.2em]">Mark Safe</span>
                </div>
              </button>
              
              <button 
                onClick={() => handleDecision(true)}
                className="group relative"
              >
                 <div className="absolute inset-0 bg-danger/10 blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className="relative bg-slate-800/50 hover:bg-danger/10 border border-white/5 hover:border-danger/40 text-slate-300 hover:text-danger font-black py-5 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all">
                  <EyeIcon className="w-6 h-6 transition-transform group-hover:scale-125" />
                  <span className="text-[10px] uppercase tracking-[0.2em]">Flag Threat</span>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
