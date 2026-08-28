import React, { useState, useEffect } from 'react';
import { generateQrLevels, GameLevel, QrScenario } from '../services/securityLabService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';
import { QrCodeIcon, ShieldCheckIcon, EyeIcon, CameraIcon } from './Icons';

interface QrScamDetectorProps {
  onBack: () => void;
}

export const QrScamDetector: React.FC<QrScamDetectorProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<GameLevel[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [stage, setStage] = useState<'scan' | 'inspect' | 'feedback'>('scan');
  const [lastResult, setLastResult] = useState<boolean>(false);
  const [isScanningActive, setIsScanningActive] = useState(false);

  useEffect(() => {
    const generated = generateQrLevels(100);
    setLevels(generated);
    loadGameProgress('progress_qr_detector').then(data => {
      if (data) {
        setCurrentIndex(Math.max(0, data.level - 1));
        setScore(data.score || 0);
        setStreak(data.streak || 0);
      }
    });
  }, []);

  const level = levels[currentIndex];
  const scenario = level?.scenario as QrScenario;

  const handleScan = () => {
    if (stage !== 'scan') return;
    setIsScanningActive(true);
    
    // Simulate camera scan
    setTimeout(() => {
      setIsScanningActive(false);
      setStage('inspect');
    }, 2000);
  };

  const handleDecision = (isDangerous: boolean) => {
    if (stage !== 'inspect' || !scenario) return;

    const correct = isDangerous === scenario.isMalicious;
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
      setStage('scan');
      setIsScanningActive(false);
      saveGameProgress('progress_qr_detector', { level: nextIdx + 1, score, streak });
    }
  };

  if (!level || !scenario) return <div className="p-8 text-center text-white font-mono">Loading Camera...</div>;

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
            <p className="text-xl font-black text-pink-400">{streak}🔥</p>
          </div>
        </div>
      </div>

      {/* Simulator Container */}
      <div className="bg-slate-950 border border-pink-500/30 rounded-3xl overflow-hidden shadow-2xl mb-6 flex flex-col min-h-[500px]">
        {stage === 'scan' ? (
          <div className="flex-1 flex flex-col p-10 relative overflow-hidden group">
            {/* Viewfinder Mockup */}
            <div className="flex-1 border-2 border-white/10 rounded-2xl relative bg-slate-900/50 flex items-center justify-center">
              {/* Corner Brackets */}
              <div className="absolute top-6 left-6 w-10 h-10 border-t-4 border-l-4 border-pink-500 rounded-tl-xl animate-pulse"></div>
              <div className="absolute top-6 right-6 w-10 h-10 border-t-4 border-r-4 border-pink-500 rounded-tr-xl animate-pulse"></div>
              <div className="absolute bottom-6 left-6 w-10 h-10 border-b-4 border-l-4 border-pink-500 rounded-bl-xl animate-pulse"></div>
              <div className="absolute bottom-6 right-6 w-10 h-10 border-b-4 border-r-4 border-pink-500 rounded-br-xl animate-pulse"></div>

              {isScanningActive && (
                 <div className="absolute inset-0 bg-pink-500/5 backdrop-blur-sm flex flex-col items-center justify-center z-10 animate-fadeIn">
                    <p className="text-pink-400 font-black tracking-widest uppercase mb-4 text-xs animate-pulse">
                      &gt; LOCKING SIGNAL
                    </p>
                    <div className="w-1 h-20 bg-pink-500 shadow-[0_0_20px_rgba(236,72,153,0.8)] absolute top-0 animate-scanLine h-full"></div>
                 </div>
              )}

              {/* The "Physical" QR Code in Context */}
              <div className="text-center group-hover:scale-110 transition-transform duration-700">
                <div className="bg-white p-6 rounded-2xl shadow-xl border-4 border-slate-600/20 mb-4 inline-block">
                  <QrCodeIcon className="w-40 h-40 text-slate-900" />
                </div>
                <div className="bg-slate-800/80 p-3 rounded-xl border border-white/10 flex items-center gap-2 max-w-xs mx-auto">
                   <div className="w-2 h-2 rounded-full bg-pink-500"></div>
                   <p className="text-white text-[10px] font-bold tracking-widest uppercase truncate">{scenario.physicalContext}: {scenario.locationName}</p>
                </div>
              </div>
            </div>

            <button 
              onClick={handleScan}
              disabled={isScanningActive}
              className="mt-8 bg-pink-600 hover:bg-pink-500 disabled:opacity-50 text-white font-black py-4 px-12 rounded-2xl shadow-xl transition-all flex items-center justify-center gap-3 active:scale-95 uppercase tracking-widest"
            >
              <CameraIcon className="w-5 h-5" />
              {isScanningActive ? "SCANNING..." : "SCAN QR CODE"}
            </button>
          </div>
        ) : stage === 'inspect' ? (
          <div className="flex-1 flex flex-col p-10 animate-fadeIn">
             <div className="p-8 bg-slate-900 border border-white/5 rounded-3xl mb-10 flex flex-col items-center text-center">
                <div className="bg-white/5 p-4 rounded-full mb-6">
                  <QrCodeIcon className="w-12 h-12 text-pink-500" />
                </div>
                <p className="text-slate-500 text-[10px] font-bold tracking-widest uppercase mb-2">SCAN_RESULT: DECODED_URL</p>
                <div className="text-xl font-bold text-white break-all bg-black/40 p-5 rounded-2xl border border-white/5 max-w-md">
                  {scenario.qrContent}
                </div>
                <div className="mt-8 pt-8 border-t border-white/5 w-full flex justify-between">
                   <div className="text-left">
                     <p className="text-slate-600 text-[10px] font-black tracking-widest uppercase mb-1">PROTO</p>
                     <p className="text-white text-xs font-bold">{scenario.qrContent.split('://')[0]}</p>
                   </div>
                   <div className="text-right">
                     <p className="text-slate-600 text-[10px] font-black tracking-widest uppercase mb-1">CONTEXT</p>
                     <p className="text-white text-xs font-bold italic">{scenario.physicalContext}</p>
                   </div>
                </div>
             </div>

             <p className="text-slate-500 text-xs mb-8 text-center italic">&gt; MISSION: Assess if the QR content is genuine or a scam based on its URL and the context where it was found.</p>

             <div className="flex gap-4">
                <button 
                  onClick={() => handleDecision(false)}
                  className="flex-1 bg-success/10 hover:bg-success/20 border border-success/30 hover:border-success text-success font-black py-5 rounded-2xl flex items-center justify-center gap-3 transition-all tracking-widest uppercase"
                >
                  <ShieldCheckIcon className="w-5 h-5" />
                  PROCEED
                </button>
                <button 
                  onClick={() => handleDecision(true)}
                  className="flex-1 bg-danger/10 hover:bg-danger/20 border border-danger/30 hover:border-danger text-danger font-black py-5 rounded-2xl flex items-center justify-center gap-3 transition-all tracking-widest uppercase"
                >
                  <EyeIcon className="w-5 h-5" />
                  FLAG AS SCAM
                </button>
             </div>
          </div>
        ) : (
          <div className="flex-1 p-10 flex flex-col items-center justify-center text-center animate-fadeIn relative">
             <div className={`text-5xl font-black mb-8 ${lastResult ? 'text-success' : 'text-danger'}`}>
              {lastResult ? '✓ SCAN_TRUSTED' : '✗ THREAT_ENTERED'}
            </div>
            
            <div className="bg-slate-900 border border-white/10 p-8 rounded-3xl mb-10 text-left w-full max-w-xl">
              <p className="text-pink-400 text-[10px] font-black tracking-widest uppercase mb-2">&gt; SYSLOG: ANALYSIS_LOG</p>
              <p className="text-slate-400 text-sm leading-relaxed">{level.explanation}</p>
              <div className="mt-6 flex flex-col gap-2">
                 <div className="bg-white/5 p-4 rounded-xl flex justify-between items-center">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">CONTENT_INTEGRITY</span>
                    <span className={`text-[10px] font-black uppercase px-2 py-1 rounded ${scenario.isMalicious ? 'bg-danger/20 text-danger' : 'bg-success/20 text-success'}`}>
                      {scenario.isMalicious ? 'COMPROMISED' : 'VERIFIED'}
                    </span>
                 </div>
              </div>
            </div>

            <button 
              onClick={nextLevel}
              className="bg-pink-600 hover:bg-pink-500 text-white font-black py-5 px-16 rounded-3xl shadow-[0_0_30px_rgba(236,72,153,0.3)] transition-all transform hover:scale-105 active:scale-95 uppercase tracking-widest"
            >
              LEVEL_X_CONTINUE
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes scanLine {
          0% { top: 0%; }
          100% { top: 100%; }
        }
        .animate-scanLine {
          animation: scanLine 2s linear infinite;
        }
      `}</style>
    </div>
  );
};
