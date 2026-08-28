import React, { useState, useEffect } from 'react';
import { generatePermissionLevels, GameLevel, PermissionScenario } from '../services/securityLabService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';
import { ListBulletIcon, ShieldCheckIcon, EyeIcon, XCircleIcon, CheckCircleIcon } from './Icons';

interface AppPermissionAnalyzerProps {
  onBack: () => void;
}

export const AppPermissionAnalyzer: React.FC<AppPermissionAnalyzerProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<GameLevel[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [stage, setStage] = useState<'playing' | 'feedback'>('playing');
  const [lastResult, setLastResult] = useState<boolean>(false);
  const [selectedActions, setSelectedActions] = useState<Record<string, 'allow' | 'deny'>>({});

  useEffect(() => {
    const generated = generatePermissionLevels(100);
    setLevels(generated);
    loadGameProgress('progress_permission').then(data => {
      if (data) {
        setCurrentIndex(Math.max(0, data.level - 1));
        setScore(data.score || 0);
        setStreak(data.streak || 0);
      }
    });
  }, []);

  const level = levels[currentIndex];
  const scenario = level?.scenario as PermissionScenario;

  const handleAction = (permName: string, action: 'allow' | 'deny') => {
    if (stage !== 'playing' || !scenario) return;
    const newActions = { ...selectedActions, [permName]: action };
    setSelectedActions(newActions);

    // If all permissions are addressed, finalize
    if (Object.keys(newActions).length === scenario.requestedPermissions.length) {
      setTimeout(() => {
        // Check if user correctly addressed each permission:
        // - Dangerous permissions MUST be denied.
        // - Safe (functional) permissions MUST be allowed.
        const allCorrect = scenario.requestedPermissions.every(p => {
          const action = newActions[p.name];
          return p.dangerous ? action === 'deny' : action === 'allow';
        });
        
        setLastResult(allCorrect);
        if (allCorrect) {
          setScore(s => s + 10 + (streak * 2));
          setStreak(s => s + 1);
        } else {
          setStreak(0);
        }
        setStage('feedback');
      }, 500);
    }
  };

  const nextLevel = () => {
    if (currentIndex < 99) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setStage('playing');
      setSelectedActions({});
      saveGameProgress('progress_permission', { level: nextIdx + 1, score, streak });
    }
  };

  if (!level || !scenario) return <div className="p-8 text-center text-white">Initializing Permission Engine...</div>;

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-24 animate-fadeIn px-4">
      {/* Premium Dashboard Header */}
      <div className="flex justify-between items-center mb-8 bg-white/5 backdrop-blur-xl p-5 rounded-[2rem] border border-white/10 shadow-2xl relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-r from-orange-500/5 to-transparent opacity-50"></div>
        <button onClick={onBack} className="relative z-10 bg-white/10 hover:bg-white/20 p-3 rounded-2xl text-slate-300 transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest border border-white/5">
           <span>←</span> DASHBOARD
        </button>
        <div className="relative z-10 flex gap-6">
          <div className="text-right">
            <p className="text-[9px] text-slate-500 font-black tracking-widest uppercase mb-1">PROTECTION_SCORE</p>
            <p className="text-2xl font-black text-white leading-none tracking-tighter">{score}</p>
          </div>
          <div className="w-[1px] h-10 bg-white/10"></div>
          <div className="text-right">
            <p className="text-[9px] text-slate-500 font-black tracking-widest uppercase mb-1">STREAK_SYNC</p>
            <p className="text-2xl font-black text-orange-400 leading-none tracking-tighter">{streak}🔥</p>
          </div>
        </div>
      </div>

      {/* Main Analysis Engine */}
      <div className="relative">
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-orange-500/10 rounded-full blur-[100px] animate-pulse-glow"></div>
        
        <div className="bg-[#0f172a]/80 backdrop-blur-2xl border border-white/10 rounded-[2.5rem] overflow-hidden shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] flex flex-col relative z-10">
          {/* Active App Profile */}
          <div className="p-8 bg-white/[0.02] border-b border-white/5 flex flex-col sm:flex-row items-center gap-8 relative overflow-hidden">
             <div className="absolute top-0 right-0 p-3">
                <div className="bg-orange-500/10 text-orange-400 text-[10px] font-black px-3 py-1 rounded-full border border-orange-500/20 uppercase tracking-widest">
                   LEVEL_{currentIndex + 1}
                </div>
             </div>
             
             <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-br from-orange-500 to-accent rounded-[2rem] blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
                <div className="relative w-24 h-24 bg-slate-900 border border-white/10 rounded-[2rem] flex items-center justify-center text-4xl font-black text-white shadow-2xl transition-transform group-hover:scale-105">
                  {scenario.icon}
                </div>
             </div>

             <div className="flex-1 text-center sm:text-left">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2">
                   <h2 className="text-3xl font-black text-white uppercase tracking-tighter">{scenario.appName}</h2>
                   <span className="bg-white/5 text-slate-400 text-[10px] font-bold px-3 py-1 rounded-lg border border-white/5 self-center sm:self-auto uppercase tracking-widest">
                      {scenario.appType}
                   </span>
                </div>
                <p className="text-slate-400 text-sm leading-relaxed max-w-md italic">"{level.description}"</p>
             </div>
          </div>

          <div className="flex-1 p-8 bg-black/20">
            {stage === 'playing' ? (
              <div className="space-y-6 max-w-2xl mx-auto">
                <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.3em] mb-6 text-center">Pending Authorization Requests</h3>
                
                {scenario.requestedPermissions.map((perm, idx) => (
                  <div key={idx} className="group relative bg-white/[0.03] hover:bg-white/[0.06] p-6 rounded-3xl border border-white/5 hover:border-orange-500/30 transition-all duration-300 animate-slideUp" style={{ animationDelay: `${idx * 0.15}s` }}>
                    <div className="flex flex-col gap-6">
                      <div className="flex items-start gap-4">
                        <div className="p-3 bg-orange-500/10 rounded-2xl border border-orange-500/20 group-hover:scale-110 transition-transform">
                          <ShieldCheckIcon className="w-6 h-6 text-orange-400" />
                        </div>
                        <div>
                          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">SYSTEM_ACCESS_REQUEST</p>
                          <h4 className="text-white font-bold text-lg leading-tight">Allow access to {perm.name}?</h4>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <button 
                          onClick={() => handleAction(perm.name, 'allow')}
                          className={`relative group/btn overflow-hidden font-black py-4 rounded-2xl transition-all border ${
                            selectedActions[perm.name] === 'allow' 
                            ? 'bg-success/20 border-success text-success shadow-[0_0_20px_rgba(34,197,94,0.2)]' 
                            : 'bg-slate-800/50 border-white/5 text-slate-400 hover:text-white hover:border-success/50'
                          }`}
                        >
                          <span className="relative z-10 tracking-widest text-xs uppercase">Allow</span>
                          {selectedActions[perm.name] === 'allow' && <div className="absolute inset-0 bg-success/10 animate-pulse"></div>}
                        </button>
                        
                        <button 
                          onClick={() => handleAction(perm.name, 'deny')}
                          className={`relative group/btn overflow-hidden font-black py-4 rounded-2xl transition-all border ${
                            selectedActions[perm.name] === 'deny' 
                            ? 'bg-danger/20 border-danger text-danger shadow-[0_0_20px_rgba(239,68,68,0.2)]' 
                            : 'bg-slate-800/50 border-white/5 text-slate-400 hover:text-white hover:border-danger/50'
                          }`}
                        >
                          <span className="relative z-10 tracking-widest text-xs uppercase">Deny</span>
                          {selectedActions[perm.name] === 'deny' && <div className="absolute inset-0 bg-danger/10 animate-pulse"></div>}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 animate-fadeIn">
                 <div className={`w-24 h-24 rounded-[2rem] flex items-center justify-center mb-6 shadow-2xl transition-transform hover:scale-110 ${lastResult ? 'bg-success/20 border-success/30' : 'bg-danger/20 border-danger/30'} border`}>
                    {lastResult ? <CheckCircleIcon className="w-12 h-12 text-success" /> : <XCircleIcon className="w-12 h-12 text-danger" />}
                 </div>

                 <h2 className={`text-4xl font-black mb-8 italic tracking-tighter ${lastResult ? 'text-success' : 'text-danger'}`}>
                    {lastResult ? 'THREAT_NEUTRALIZED' : 'PRIVACY_COMPROMISED'}
                 </h2>
                 
                 <div className="grid grid-cols-1 gap-4 w-full max-w-2xl mb-12">
                   {scenario.requestedPermissions.map((perm, idx) => (
                     <div key={idx} className={`p-6 rounded-3xl border backdrop-blur-md transition-all hover:scale-[1.02] ${perm.dangerous ? 'border-danger/30 bg-danger/5' : 'border-success/30 bg-success/5'}`}>
                       <div className="flex items-center gap-4 mb-3">
                         <div className={`p-2 rounded-xl bg-white/5`}>
                           {perm.dangerous ? <XCircleIcon className="w-5 h-5 text-danger" /> : <CheckCircleIcon className="w-5 h-5 text-success" />}
                         </div>
                         <div>
                            <p className="text-white font-black uppercase text-xs tracking-widest">{perm.name} ACCESS</p>
                            <p className={`text-[9px] font-black uppercase tracking-tighter ${perm.dangerous ? 'text-danger' : 'text-success'}`}>
                               {perm.dangerous ? 'HIGH_SECURITY_RISK' : 'VERIFIED_FUNCTIONAL_NEED'}
                            </p>
                         </div>
                         <div className="ml-auto bg-black/20 px-4 py-2 rounded-xl text-[10px] font-black text-slate-400 border border-white/5">
                            YOUR_DECISION: <span className={selectedActions[perm.name] === (perm.dangerous ? 'deny' : 'allow') ? 'text-success' : 'text-danger'}>
                               {selectedActions[perm.name]?.toUpperCase()}
                            </span>
                         </div>
                       </div>
                       <p className="text-slate-400 text-xs leading-relaxed italic border-l-2 border-white/10 pl-4">{perm.reason}</p>
                     </div>
                   ))}
                 </div>
                 
                 <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[2rem] border border-white/10 mb-12 text-left w-full max-w-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                       <ShieldCheckIcon className="w-20 h-20 text-white" />
                    </div>
                    <p className="text-orange-400 text-[10px] font-black tracking-[0.3em] uppercase mb-4">Tactical Forensics Result</p>
                    <p className="text-slate-200 text-sm leading-relaxed relative z-10 font-medium">{level.explanation}</p>
                 </div>

                 <button 
                  onClick={nextLevel}
                  className="group relative w-full max-w-sm"
                 >
                    <div className="absolute -inset-0.5 bg-orange-500 rounded-3xl blur opacity-30 group-hover:opacity-70 transition duration-500"></div>
                    <div className="relative bg-orange-600 hover:bg-orange-500 text-white font-black py-5 rounded-3xl transition-all uppercase tracking-[0.4em] text-sm shadow-2xl">
                       Initialize Next Audit
                    </div>
                 </button>
              </div>
            )}
          </div>
          
          <div className="p-4 bg-black/40 border-t border-white/5 flex justify-center items-center gap-4">
             <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse"></div>
             <p className="text-slate-500 text-[9px] font-black uppercase tracking-[0.4em]">Audit_Engine_Active // System_Secured</p>
             <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse"></div>
          </div>
        </div>
      </div>
    </div>
  );
};
