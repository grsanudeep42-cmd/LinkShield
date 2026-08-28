import React, { useState, useEffect, useRef } from 'react';
import { generateWifiLevels, GameLevel, WifiScenario } from '../services/securityLabService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';
import { WifiIcon, ShieldCheckIcon, EyeIcon, LockClosedIcon, CheckCircleIcon, XCircleIcon, ArrowPathIcon } from './Icons';

interface WifiAttackSimulatorProps {
  onBack: () => void;
}

export const WifiAttackSimulator: React.FC<WifiAttackSimulatorProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<GameLevel[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [stage, setStage] = useState<'playing' | 'connecting' | 'feedback'>('playing');
  const [lastResult, setLastResult] = useState<boolean>(false);
  const [selectedSsid, setSelectedSsid] = useState<string | null>(null);
  const [connectingProgress, setConnectingProgress] = useState(0);

  useEffect(() => {
    const generated = generateWifiLevels(100);
    setLevels(generated);
    loadGameProgress('progress_wifi').then(data => {
      if (data) {
        setCurrentIndex(Math.max(0, data.level - 1));
        setScore(data.score || 0);
        setStreak(data.streak || 0);
      }
    });
  }, []);

  const level = levels[currentIndex];
  const scenario = level?.scenario as WifiScenario;

  const handleConnect = (ssid: string, isEvilTwin: boolean, security: string) => {
    if (stage !== 'playing') return;
    setSelectedSsid(ssid);
    setStage('connecting');
    setConnectingProgress(0);

    let progress = 0;
    const interval = setInterval(() => {
      progress += 5;
      setConnectingProgress(progress);
      if (progress >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          const correct = !isEvilTwin && security !== 'Open';
          setLastResult(correct);
          if (correct) {
            setScore(s => s + 10 + (streak * 2));
            setStreak(s => s + 1);
          } else {
            setStreak(0);
          }
          setStage('feedback');
        }, 1000);
      }
    }, 100);
  };

  const nextLevel = () => {
    if (currentIndex < 99) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setStage('playing');
      setSelectedSsid(null);
      setConnectingProgress(0);
      saveGameProgress('progress_wifi', { level: nextIdx + 1, score, streak });
    }
  };

  if (!level || !scenario) return <div className="p-8 text-center text-white">Initializing Network Stack...</div>;

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-20 animate-fadeIn px-4">
      {/* Premium Header */}
      <div className="flex justify-between items-center mb-6 bg-white/5 backdrop-blur-xl p-4 rounded-3xl border border-white/10 shadow-lg">
        <button onClick={onBack} className="bg-white/10 hover:bg-white/20 p-2 rounded-xl text-slate-300 transition-all flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
           <span>←</span> HUB
        </button>
        <div className="flex gap-4">
          <div className="text-right">
            <p className="text-[9px] text-slate-500 font-black tracking-widest uppercase mb-1">XP_SCORE</p>
            <p className="text-xl font-black text-white leading-none">{score}</p>
          </div>
          <div className="w-[1px] h-8 bg-white/10 mx-2"></div>
          <div className="text-right">
            <p className="text-[9px] text-slate-500 font-black tracking-widest uppercase mb-1">STREAK</p>
            <p className="text-xl font-black text-cyan-400 leading-none">{streak}🔥</p>
          </div>
        </div>
      </div>

      {/* Device Simulation Framework */}
      <div className="relative mx-auto w-full max-w-md">
        {/* Glow Effect */}
        <div className="absolute -inset-4 bg-cyan-500/10 rounded-[4rem] blur-3xl opacity-30"></div>
        
        <div className="relative bg-[#0b0f1a] border-[8px] border-[#1e293b] rounded-[3.5rem] overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)] min-h-[650px] flex flex-col">
          {/* Status Bar */}
          <div className="bg-black/40 px-8 py-3 flex justify-between items-center text-[10px] text-white font-bold tracking-tight">
            <span>12:42</span>
            <div className="flex items-center gap-2">
               <WifiIcon className="w-3.5 h-3.5" />
               <div className="w-6 h-3 border border-white/30 rounded-[2px] p-[1px]">
                  <div className="w-full h-full bg-success"></div>
               </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-hide flex flex-col">
            {stage === 'playing' ? (
              <div className="p-8 flex flex-col">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-4xl font-black text-white tracking-tight">Wi-Fi</h2>
                  <div className="p-2 bg-white/5 rounded-full">
                    <ArrowPathIcon className="w-4 h-4 text-cyan-400 animate-spin-slow" />
                  </div>
                </div>

                <div className="bg-white/5 rounded-[2rem] p-6 mb-8 border border-white/5">
                   <div className="flex items-center justify-between mb-2">
                      <span className="text-white font-bold">Wi-Fi System</span>
                      <div className="w-10 h-5 bg-cyan-500 rounded-full relative">
                         <div className="absolute right-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow-md"></div>
                      </div>
                   </div>
                   <p className="text-slate-500 text-[10px] uppercase font-black tracking-widest">Scanning_Nearby_AP...</p>
                </div>

                <div className="space-y-3">
                  {scenario.availableNetworks.map((net, idx) => {
                    const isOpen = net.security === 'Open';
                    return (
                    <div 
                      key={idx}
                      onClick={() => handleConnect(net.ssid, net.isEvilTwin, net.security)}
                      className="group bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center justify-between cursor-pointer hover:bg-white/10 hover:border-cyan-500/30 transition-all active:scale-95 animate-slideLeft opacity-0"
                      style={{ animationDelay: `${idx * 0.1}s` }}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-xl group-hover:scale-110 transition-transform ${isOpen ? 'bg-danger/10' : 'bg-cyan-500/10'}`}>
                          <WifiIcon className={`w-5 h-5 ${isOpen ? 'text-danger' : 'text-cyan-400'}`} />
                        </div>
                        <div>
                          <h4 className="text-white font-bold">{net.ssid}</h4>
                          <div className="flex items-center gap-1.5 mt-0.5">
                             {net.security !== 'Open' ? <LockClosedIcon className="w-3 h-3 text-success" /> : <div className="w-1.5 h-1.5 rounded-full bg-danger"></div>}
                             <span className={`text-[9px] font-black uppercase tracking-tighter ${net.security === 'Open' ? 'text-danger' : 'text-slate-500'}`}>
                                {net.security} Protocol
                             </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-0.5 items-end h-3">
                        {[1, 2, 3, 4].map(i => (
                          <div key={i} className={`w-0.5 rounded-full ${i <= net.signal ? 'bg-white' : 'bg-white/10'}`} style={{ height: `${i * 25}%` }}></div>
                        ))}
                      </div>
                    </div>
                    );
                  })}
                </div>

                <div className="mt-10 p-6 bg-cyan-500/5 rounded-2xl border border-cyan-500/10 text-center">
                   <p className="text-cyan-400 text-[10px] font-bold uppercase tracking-widest leading-relaxed">
                      Mission Intelligence: Secure the link by identifying the official router. Avoid insecure clones.
                   </p>
                </div>
              </div>
            ) : stage === 'connecting' ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center bg-slate-900/50 backdrop-blur-2xl">
                 <div className="w-20 h-20 mb-8 flex items-center justify-center">
                    <div className="absolute w-20 h-20 border-2 border-cyan-500/20 rounded-full"></div>
                    <div className="absolute w-20 h-20 border-2 border-t-cyan-500 rounded-full animate-spin"></div>
                    <WifiIcon className="w-8 h-8 text-cyan-400 animate-pulse" />
                 </div>
                 <h3 className="text-2xl font-black text-white italic mb-2">AUTH_LINK</h3>
                 <p className="text-slate-500 text-[10px] uppercase font-bold tracking-widest mb-10">Handshake in progress...</p>
                 
                 <div className="w-full max-w-[200px] h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="bg-cyan-500 h-full transition-all duration-300" style={{ width: `${connectingProgress}%` }}></div>
                 </div>
              </div>
            ) : (
              <div className="flex-1 p-8 flex flex-col items-center justify-center text-center animate-fadeIn">
                 <div className={`w-20 h-20 rounded-[2rem] flex items-center justify-center mb-6 shadow-2xl ${lastResult ? 'bg-success/20 border-success/30' : 'bg-danger/20 border-danger/30'} border`}>
                    {lastResult ? <CheckCircleIcon className="w-10 h-10 text-success" /> : <XCircleIcon className="w-10 h-10 text-danger" />}
                 </div>

                 <h2 className={`text-4xl font-black mb-4 italic tracking-tighter ${lastResult ? 'text-success' : 'text-danger'}`}>
                    {lastResult ? 'VERIFIED' : 'BREACHED'}
                 </h2>
                 
                 <div className="bg-white/5 border border-white/10 rounded-3xl p-6 text-left w-full shadow-2xl mb-10 overflow-hidden relative">
                    <div className={`absolute top-0 right-0 w-24 h-24 blur-3xl opacity-20 ${lastResult ? 'bg-success' : 'bg-danger'}`}></div>
                    <h4 className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Tactical Report</h4>
                    <p className="text-slate-200 text-sm leading-relaxed relative z-10">{level.explanation}</p>
                 </div>

                 <button 
                  onClick={nextLevel}
                  className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-black py-4 rounded-2xl shadow-xl transition-all uppercase tracking-widest text-sm"
                 >
                    Next Mission
                 </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
