import React, { useState, useEffect, useRef } from 'react';
import { generate100DefenseLevels, calculatePasswordStrength, DefenseLevel } from '../services/terminalDefenseService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';

interface TerminalDefenseProps {
  onBack: () => void;
}

export const TerminalDefense: React.FC<TerminalDefenseProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<DefenseLevel[]>([]);
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  
  const [password, setPassword] = useState('');
  const [hackerProgress, setHackerProgress] = useState(0);
  const [gameState, setGameState] = useState<'playing' | 'won' | 'lost'>('playing');
  
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLevels(generate100DefenseLevels());
    loadGameProgress('progress_password').then(data => {
      if (data) setCurrentLevelIndex(Math.max(0, data.level - 1));
    });
  }, []);

  const level = levels[currentLevelIndex];
  
  const { strength, feedback } = level ? calculatePasswordStrength(password, level) : { strength: 0, feedback: [] };

  useEffect(() => {
    if (gameState === 'playing' && inputRef.current) {
      inputRef.current.focus();
    }
  }, [gameState, currentLevelIndex]);

  useEffect(() => {
    if (gameState !== 'playing' || !level) return;
    
    // Smooth progress calculation using timestamp logic avoids setInterval drift
    let startTime = Date.now();
    let duration = level.hackerSpeedMs * 100; // e.g. 150ms * 100 = 15000ms

    const interval = setInterval(() => {
      let elapsed = Date.now() - startTime;
      let percentage = Math.min(100, Math.floor((elapsed / duration) * 100));
      setHackerProgress(percentage);
      if (percentage >= 100) {
        clearInterval(interval);
        setGameState('lost');
      }
    }, 100); // 100ms render tick

    return () => clearInterval(interval);
  }, [gameState, level]);

  useEffect(() => {
    if (gameState === 'playing' && strength >= 100) {
      setGameState('won');
    }
  }, [strength, gameState]);

  if (!level) return <div className="p-8 text-[#0f0] font-mono">Loading...</div>;

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-24 animate-fadeIn font-mono px-2">
      <button
        onClick={onBack}
        className="self-start text-slate-500 hover:text-white mb-4 flex items-center gap-2 transition-colors uppercase tracking-widest text-sm font-bold"
      >
        <span className="text-xl">←</span> EXIT_TERMINAL
      </button>

      {/* Main Terminal Window */}
      <div className="bg-[#0f172a] p-8 sm:p-10 rounded-xl border border-[#1e293b] shadow-2xl relative">
        
        {/* Header Block */}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-widest text-[#22c55e] uppercase mb-8">
          _ TERMINAL_DEFENSE
        </h1>

        <div className="mb-10 text-slate-300">
          <p className="leading-relaxed text-sm sm:text-base">
            WARNING: BRUTE FORCE IN PROGRESS. Construct an unbreakable cipher (100% Strength) to lock out the attacker.
          </p>
        </div>

        {/* Hacker Bar */}
        <div className="mb-8">
          <div className="flex justify-between uppercase tracking-widest mb-3 font-bold text-sm">
            <span className="text-red-500">HACKER PROGRESS</span>
            <span className="text-red-500">{hackerProgress}%</span>
          </div>
          <div className="h-6 bg-[#1e293b] rounded-md overflow-hidden">
            <div 
              className="h-full bg-red-500 transition-all duration-100 ease-linear rounded-md" 
              style={{ width: hackerProgress + '%' }}
            />
          </div>
        </div>

        {/* Defense Bar */}
        <div className="mb-12">
          <div className="flex justify-between uppercase tracking-widest mb-3 font-bold text-sm">
            <span className="text-[#22c55e]">DEFENSE STRENGTH</span>
            <span className="text-[#22c55e]">{strength}%</span>
          </div>
          <div className="h-6 bg-[#1e293b] rounded-md overflow-hidden">
            <div 
              className="h-full bg-[#22c55e] transition-all duration-150 ease-out rounded-md" 
              style={{ width: strength + '%' }}
            />
          </div>
        </div>

        {/* Input Box Area */}
        {gameState === 'playing' ? (
          <div>
            <div className="border-[2px] border-[#1e293b] bg-[#0b1120] rounded-xl p-5 mb-6">
              <input 
                ref={inputRef}
                type="text" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-transparent border-none outline-none text-slate-200 w-full font-mono text-lg sm:text-xl placeholder-slate-600"
                placeholder="Enter defensive cipher..."
                autoComplete="off"
                spellCheck="false"
              />
            </div>

            {/* Password Rules */}
            <div className="text-slate-400 text-sm sm:text-base space-y-2">
              <p>- minimum {level.requiredLength} chars</p>
              {level.requireUppercase && <p>- upper & lowercase</p>}
              {level.requireNumbers && <p>- numbers</p>}
              {level.requireSymbols && <p>- special characters</p>}
              {level.noRepeatingChars && <p>- no repeating characters</p>}
              {level.noCommonWords && <p>- no common words</p>}
              
              {/* Dynamic Failure Feedbacks */}
              {feedback.map((f, i) => (
                <p key={i} className="text-red-400 font-bold mt-2">{f}</p>
              ))}
            </div>
          </div>
        ) : (
          <div className="border-[2px] border-[#1e293b] bg-[#0b1120] rounded-xl p-8 mb-6 text-center">
            {gameState === 'won' ? (
              <>
                <h3 className="text-2xl font-bold text-[#22c55e] mb-2 uppercase tracking-widest">Breach Repulsed!</h3>
                <p className="text-slate-400 mb-8">Access secured. Proceeding to higher threat level.</p>
                <div className="flex justify-center flex-col sm:flex-row gap-4">
                  <button onClick={onBack} className="bg-transparent border border-slate-600 text-slate-400 hover:text-white hover:border-slate-400 px-6 py-3 rounded-lg font-bold tracking-widest uppercase transition-colors">Abort</button>
                  <button onClick={() => {
                    if (currentLevelIndex < 99) {
                      const nextIdx = currentLevelIndex + 1;
                      setCurrentLevelIndex(nextIdx);
                      setPassword('');
                      setHackerProgress(0);
                      setGameState('playing');
                      saveGameProgress('progress_password', { level: nextIdx + 1 });
                    }
                  }} className="bg-[#22c55e] hover:bg-green-400 text-[#0b1120] px-6 py-3 rounded-lg font-bold tracking-widest uppercase transition-colors">Start Level {level.level + 1}</button>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-2xl font-bold text-red-500 mb-2 uppercase tracking-widest">System Compromised</h3>
                <p className="text-slate-400 mb-8">The attacker breached your defenses.</p>
                <div className="flex justify-center flex-col sm:flex-row gap-4">
                  <button onClick={onBack} className="bg-transparent border border-slate-600 text-slate-400 hover:text-white hover:border-slate-400 px-6 py-3 rounded-lg font-bold tracking-widest uppercase transition-colors">Abort</button>
                  <button onClick={() => {
                    setPassword('');
                    setHackerProgress(0);
                    setGameState('playing');
                  }} className="bg-red-500 hover:bg-red-400 text-white px-6 py-3 rounded-lg font-bold tracking-widest uppercase transition-colors">Retry Login</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
