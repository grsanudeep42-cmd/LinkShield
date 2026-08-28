import React, { useState, useEffect } from 'react';
import { generate100DetectiveLevels, PhishingDetectiveLevel } from '../services/phishingDetectiveService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';
import { ShieldCheckIcon, EyeIcon, TrashIcon, ExclamationTriangleIcon, HistoryIcon } from './Icons';

interface PhishingDetectiveProps {
  onBack: () => void;
}

export const PhishingDetective: React.FC<PhishingDetectiveProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<PhishingDetectiveLevel[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [stage, setStage] = useState<'playing' | 'feedback'>('playing');
  const [lastResult, setLastResult] = useState<boolean>(false);

  useEffect(() => {
    const generated = generate100DetectiveLevels();
    setLevels(generated);
    loadGameProgress('progress_phishing').then(data => {
      if (data) {
        setCurrentIndex(Math.max(0, data.level - 1));
        setScore(data.score || 0);
        setStreak(data.streak || 0);
      }
    });
  }, []);

  const level = levels[currentIndex];

  const handleAction = (userThinksPhishing: boolean) => {
    if (stage !== 'playing' || !level) return;
    
    const correct = userThinksPhishing === level.isPhishing;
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
      saveGameProgress('progress_phishing', { level: nextIdx + 1, score, streak });
    }
  };

  if (!level) return <div className="p-8 text-center text-white">Initializing Inbox...</div>;

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-24 animate-fadeIn px-2">
      {/* Simulation Header */}
      <div className="flex justify-between items-center mb-6">
        <button onClick={onBack} className="text-slate-400 hover:text-white flex items-center gap-2 transition-colors">
          <span className="text-xl">←</span> HUB
        </button>
        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-[10px] text-slate-500 font-bold tracking-widest uppercase">SCORE</p>
            <p className="text-2xl font-black text-white">{score}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-500 font-bold tracking-widest uppercase">STREAK</p>
            <p className="text-2xl font-black text-danger">{streak}🔥</p>
          </div>
        </div>
      </div>

      {/* App Simulation Mockup */}
      <div className="bg-slate-900 border border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col min-h-[550px]">
        {/* Email App Header */}
        <div className="bg-[#1e293b] p-6 border-b border-white/5 flex items-center justify-between">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-danger/20 rounded-full flex items-center justify-center">
                 <EyeIcon className="w-5 h-5 text-danger" />
              </div>
              <div>
                 <h2 className="text-white font-bold">SecureMail</h2>
                 <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Incoming Message Analysis</p>
              </div>
           </div>
           <div className="flex gap-2">
              <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                 <HistoryIcon className="w-4 h-4 text-slate-400" />
              </div>
           </div>
        </div>

        {/* Level Banner */}
        <div className="bg-orange-500/10 p-3 text-center border-b border-orange-500/20">
           <p className="text-orange-400 text-[10px] font-black uppercase tracking-[0.2em]">MISSION_LVL_{level.level}: {level.scenarioTitle}</p>
        </div>

        <div className="flex-1 p-6 sm:p-10 bg-slate-900 relative">
          {/* Content Window */}
          <div className="bg-white rounded-2xl shadow-xl overflow-hidden mb-10 max-w-xl mx-auto border-4 border-slate-700/50">
             {/* Virtual Browser Top Bar */}
             <div className="bg-slate-100 p-3 flex items-center gap-2 border-b border-slate-200">
                <div className="flex gap-1 pr-4">
                  <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                  <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                </div>
                <div className="flex-1 bg-white border border-slate-200 rounded px-2 py-0.5 text-[10px] text-slate-400 font-mono truncate">
                  {level.type === 'url' ? level.content : 'inbox://mail-view/content'}
                </div>
             </div>
             
             {/* Content Area */}
             <div className="p-8 text-slate-800 font-sans">
                {level.type === 'message_link' ? (
                   <div className="flex flex-col gap-4">
                      <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                         <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-500">S</div>
                         <div>
                            <p className="text-xs font-bold">Security Team</p>
                            <p className="text-[9px] text-slate-400">to me</p>
                         </div>
                      </div>
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{level.content}</p>
                   </div>
                ) : (
                   <div className="p-10 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center">
                      <p className="text-blue-600 font-mono text-lg break-all underline">{level.content}</p>
                      <p className="text-slate-400 text-[9px] mt-4 uppercase font-bold tracking-widest">Inspection Target Link</p>
                   </div>
                )}
             </div>
          </div>

          {/* Action Bar & Feedback Overlay */}
          {stage === 'playing' ? (
             <div className="max-w-md mx-auto grid grid-cols-2 gap-4 animate-slideUp">
                <button 
                  onClick={() => handleAction(false)}
                  className="bg-success text-white font-black py-4 rounded-2xl shadow-lg shadow-success/20 hover:scale-105 transition-all text-sm tracking-widest uppercase flex items-center justify-center gap-2"
                >
                   <ShieldCheckIcon className="w-4 h-4" /> SAFE
                </button>
                <button 
                  onClick={() => handleAction(true)}
                  className="bg-danger text-white font-black py-4 rounded-2xl shadow-lg shadow-danger/20 hover:scale-105 transition-all text-sm tracking-widest uppercase flex items-center justify-center gap-2"
                >
                  <ExclamationTriangleIcon className="w-4 h-4" /> PHISHING
                </button>
             </div>
          ) : (
             <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-slate-900/80 backdrop-blur-sm z-30 animate-fadeIn">
                <div className={`w-full max-w-lg rounded-3xl p-8 border shadow-2xl flex flex-col items-center text-center ${lastResult ? 'bg-slate-800/90 border-success/30' : 'bg-slate-800/90 border-danger/30'}`}>
                   <div className={`text-4xl font-black mb-4 ${lastResult ? 'text-success' : 'text-danger'}`}>
                      {lastResult ? 'SCAN_PASSED' : 'SCAN_FAILED'}
                   </div>
                   <p className="text-white text-base font-bold mb-3 italic">
                      "Reality Check: This was {level.isPhishing ? 'a PHISHING ATTEMPT' : 'a SECURE LINK'}"
                   </p>
                   <p className="text-slate-300 text-sm leading-relaxed mb-8 max-w-sm">
                      {level.explanation}
                   </p>
                   <button 
                      onClick={nextLevel}
                      className="w-full bg-primary hover:bg-accent text-white font-black py-4 rounded-2xl transition-all shadow-xl uppercase tracking-widest text-xs"
                   >
                      Next Investigation
                   </button>
                </div>
             </div>
          )}
        </div>

        {/* Tooltip Footer */}
        {stage === 'playing' && (
           <div className="p-4 bg-black/40 text-center text-slate-600 text-[9px] uppercase tracking-widest font-black flex items-center justify-center gap-6">
              <span>CHECK_SENDER_DOMAIN</span>
              <div className="w-1 h-1 rounded-full bg-slate-800"></div>
              <span>DETECT_HOMOGRAPHS</span>
              <div className="w-1 h-1 rounded-full bg-slate-800"></div>
              <span>INSPECT_SSL_LOCK</span>
           </div>
        )}
      </div>
    </div>
  );
};
