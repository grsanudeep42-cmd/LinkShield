import React, { useState, useEffect } from 'react';
import { generate100Levels, CTFLevel, EmailToken } from '../services/ctfGeneratorService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';

interface CaptureTheFlagProps {
  onBack: () => void;
}

export const CaptureTheFlag: React.FC<CaptureTheFlagProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<CTFLevel[]>([]);
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const [foundFlags, setFoundFlags] = useState<string[]>([]);
  const [strikes, setStrikes] = useState(0);
  const [gameState, setGameState] = useState<'playing' | 'won' | 'lost'>('playing');
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);

  useEffect(() => {
    setLevels(generate100Levels());
    loadGameProgress('progress_ctf').then(data => {
      if (data) setCurrentLevelIndex(Math.max(0, data.level - 1));
    });
  }, []);

  const currentLevel = levels[currentLevelIndex];

  const handleTokenClick = (token: EmailToken) => {
    if (!currentLevel || gameState !== 'playing' || foundFlags.includes(token.id)) return;

    const flagsInLevel = currentLevel.elements.flatMap(e => e.tokens.filter(t => t.isSuspicious));

    if (token.isSuspicious) {
      const newFlags = [...foundFlags, token.id];
      setFoundFlags(newFlags);
      if (newFlags.length >= flagsInLevel.length) {
        setGameState('won');
        setTimeout(() => setShowFeedbackDialog(true), 500);
      }
    } else {
      const newStrikes = strikes + 1;
      setStrikes(newStrikes);
      if (newStrikes >= 3) {
        setGameState('lost');
        setTimeout(() => setShowFeedbackDialog(true), 500);
      }
    }
  };

  const nextLevel = () => {
    if (currentLevelIndex < 99) {
      const nextIdx = currentLevelIndex + 1;
      setCurrentLevelIndex(nextIdx);
      resetLevelState();
      saveGameProgress('progress_ctf', { level: nextIdx + 1 });
    }
  };

  const retryLevel = () => {
    resetLevelState();
  };

  const resetLevelState = () => {
    setFoundFlags([]);
    setStrikes(0);
    setGameState('playing');
    setShowFeedbackDialog(false);
  };

  if (!currentLevel) return <div className="p-8 text-center text-white">Generating secure environment...</div>;

  const allFlagsInLevel = currentLevel.elements.flatMap(e => e.tokens.filter(t => t.isSuspicious));
  const requiredFlags = allFlagsInLevel.length;

  const TokenSpan: React.FC<{ token: EmailToken, onTokenClick: () => void, isFound: boolean }> = ({ token, onTokenClick, isFound }) => {
    const isWhitespace = /^\s+$/.test(token.text);

    if (isWhitespace) {
      return <span>{token.text}</span>;
    }

    if (token.text.includes('\n')) {
      return (
        <span>
          {token.text.split('\n').map((line, i, arr) => {
            const lineIsWhitespace = /^\s*$/.test(line);
            let cls = '';
            if (!lineIsWhitespace) {
              cls = 'cursor-pointer transition-colors duration-150 rounded px-[2px] mx-[1px] hover:bg-slate-200 hover:text-slate-900';
              if (isFound) cls += ' bg-danger/20 text-danger font-bold border-b-2 border-danger';
            }
            return (
              <React.Fragment key={i}>
                <span onClick={lineIsWhitespace ? undefined : onTokenClick} className={cls}>{line}</span>
                {i < arr.length - 1 && <br />}
              </React.Fragment>
            );
          })}
        </span>
      );
    }
    
    let spanClass = "cursor-pointer transition-colors duration-150 rounded px-[2px] mx-[1px] hover:bg-slate-200 hover:text-slate-900";
    if (isFound) spanClass += " bg-danger/20 text-danger font-bold border-b-2 border-danger";
    
    return (
      <span onClick={onTokenClick} className={spanClass}>
        {token.text}
      </span>
    );
  };

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto pb-20 animate-fadeIn">
      {/* Back Button */}
      <button 
        onClick={onBack}
        className="self-start text-slate-400 hover:text-white mb-6 flex items-center gap-2 transition-colors"
      >
        <span className="text-xl">←</span> Back to Hub
      </button>

      {/* Top Header Card */}
      <div className="bg-slate-800 border-2 border-slate-700 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center shadow-lg mb-8">
        <div className="mb-4 sm:mb-0">
          <h2 className="text-2xl font-bold text-white mb-1">
            Case #{currentLevel.level.toString().padStart(3, '0')}: {currentLevel.scenarioName}
          </h2>
          <p className="text-sm text-slate-400 mb-2">
            Tap the {requiredFlags} suspicious element{requiredFlags === 1 ? '' : 's'} in the email below.
          </p>
          <div className="text-xs font-bold text-primary tracking-wider uppercase">
            LEVEL {currentLevel.level} / 100
          </div>
        </div>

        <div className="flex items-center gap-6 sm:gap-8 border-l-0 sm:border-l-2 border-slate-700 sm:pl-8 mt-2 sm:mt-0">
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-400 font-bold tracking-widest uppercase mb-1">FLAGS</span>
            <div className="text-4xl font-black text-accent">
              {foundFlags.length} <span className="text-2xl text-slate-500">/ {requiredFlags}</span>
            </div>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-400 font-bold tracking-widest uppercase mb-1">STRIKES</span>
            <div className="flex gap-1 text-2xl font-black">
              {[1, 2, 3].map(i => (
                <span key={i} className={i <= strikes ? 'text-danger animate-pulse' : 'text-slate-600'}>
                  X
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Email Body Card */}
      <div className="bg-[#f3f6fa] rounded-xl overflow-hidden shadow-2xl relative transition-all duration-300">
        <div className="p-6 sm:p-10 flex flex-col gap-2 text-slate-800 text-lg leading-relaxed">
          {currentLevel.elements.map((el) => {
            if (el.type === 'sender') {
              return (
                <div key={el.id} className="flex items-center gap-4 border-b border-slate-200 pb-4 mb-4">
                  <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center text-xl font-bold shadow-sm shrink-0">
                    {currentLevel.brand.charAt(0).toUpperCase()}
                  </div>
                  <div className="leading-relaxed">
                    {el.tokens.map(token => (
                      <TokenSpan key={token.id} token={token} onTokenClick={() => handleTokenClick(token)} isFound={foundFlags.includes(token.id)} />
                    ))}
                  </div>
                </div>
              );
            }

            if (el.type === 'body') {
              return (
                <div key={el.id} className="mb-2">
                  {el.tokens.map(token => (
                    <TokenSpan key={token.id} token={token} onTokenClick={() => handleTokenClick(token)} isFound={foundFlags.includes(token.id)} />
                  ))}
                </div>
              );
            }

            if (el.type === 'cta_button') {
              return (
                <div key={el.id} className="flex justify-center my-6">
                  {el.tokens.map(token => {
                    let btnClass = "bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded shadow-md text-lg transition-colors";
                    if (foundFlags.includes(token.id)) btnClass += " ring-4 ring-danger bg-danger";
                    return (
                      <button 
                        key={token.id}
                        onClick={() => handleTokenClick(token)}
                        className={btnClass}
                      >
                        {token.text}
                      </button>
                    );
                  })}
                </div>
              );
            }

            if (el.type === 'footer') {
              return (
                <div key={el.id} className="mt-8 pt-4 border-t border-slate-200 text-xs text-slate-400 text-center">
                  {el.tokens.map(token => (
                    <TokenSpan key={token.id} token={token} onTokenClick={() => handleTokenClick(token)} isFound={foundFlags.includes(token.id)} />
                  ))}
                </div>
              );
            }

            return null;
          })}
        </div>

        {/* End Game Overlay */}
        {showFeedbackDialog && (
          <div className="absolute inset-0 bg-slate-900/95 flex flex-col items-center justify-center p-6 text-center z-10 animate-fadeIn modal-backdrop">
            <h2 className={"text-3xl font-bold mb-2 " + (gameState === 'won' ? 'text-success' : 'text-danger')}>
              {gameState === 'won' ? 'Mission Accomplished!' : 'Mission Failed'}
            </h2>
            <p className="text-slate-300 mb-8 max-w-lg">
              {gameState === 'won' 
                ? "Excellent work detective! You identified all the malicious flags. Here is why they were dangerous:" 
                : "You fell for the simulation. Remember, phishing emails use manipulative tactics. Let's review the flags:"}
            </p>
            
            <div className="flex flex-col gap-4 text-left w-full max-w-2xl mb-8 max-h-[50vh] overflow-y-auto custom-scrollbar pr-2">
              {allFlagsInLevel.map((el, i) => (
                <div key={el.id} className="bg-slate-800 p-4 rounded-lg border-l-4 border-danger">
                  <p className="font-bold text-white mb-1">Flag {i + 1}: "{el.text.trim()}"</p>
                  <p className="text-sm text-slate-400">{el.explanation}</p>
                </div>
              ))}
            </div>

            {gameState === 'won' ? (
              <button onClick={nextLevel} className="bg-primary hover:bg-accent text-white font-bold py-3 px-8 rounded-lg shadow-lg text-lg transition-transform transform hover:scale-105">
                Proceed to Level {currentLevel.level + 1}
              </button>
            ) : (
              <button onClick={retryLevel} className="bg-slate-700 hover:bg-slate-600 border border-slate-500 text-white font-bold py-3 px-8 rounded-lg shadow-lg text-lg transition-transform transform hover:scale-105">
                Try Level Again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
