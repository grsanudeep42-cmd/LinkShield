import React, { useState, useEffect, useRef } from 'react';
import { generate100ChatLevels, ChatScenario, ChatMessage } from '../services/scamChatService';
import { saveGameProgress, loadGameProgress } from '../services/storageService';

interface ScamChatProps {
  onBack: () => void;
}

export const ScamChat: React.FC<ScamChatProps> = ({ onBack }) => {
  const [levels, setLevels] = useState<ChatScenario[]>([]);
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);

  const [visibleMessages, setVisibleMessages] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [showChoices, setShowChoices] = useState(false);
  
  const [gameState, setGameState] = useState<'playing' | 'feedback'>('playing');
  const [lastActionCorrect, setLastActionCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [startTime, setStartTime] = useState<number | null>(null);

  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLevels(generate100ChatLevels());
    loadGameProgress('progress_scam').then(data => {
      if (data) {
        setCurrentLevelIndex(Math.max(0, data.level - 1));
        if (data.score) setScore(data.score);
      }
    });
  }, []);

  const level = levels[currentLevelIndex];

  // Message playback logic
  useEffect(() => {
    if (!level || gameState !== 'playing') return;
    
    setVisibleMessages([]);
    setShowChoices(false);
    setIsTyping(false);

    let timeouts: NodeJS.Timeout[] = [];
    let accumulatedTime = 0;

    level.messages.forEach((msg, idx) => {
      // Start typing indicator slightly before message appears
      if (msg.sender === 'scammer') {
        const typeStart = setTimeout(() => {
          setIsTyping(true);
        }, accumulatedTime + (msg.delayMs * 0.2));
        timeouts.push(typeStart);
      }

      accumulatedTime += msg.delayMs;

      const msgShow = setTimeout(() => {
        setIsTyping(false);
        setVisibleMessages(prev => [...prev, msg]);
        
        // If last message, show choices
        if (idx === level.messages.length - 1) {
          setTimeout(() => {
            setShowChoices(true);
            setStartTime(Date.now());
          }, 800);
        }
      }, accumulatedTime);
      
      timeouts.push(msgShow);
    });

    return () => timeouts.forEach(clearTimeout);
  }, [level, gameState]);

  // Auto-scroll chat gracefully without triggering window shifts
  useEffect(() => {
    if (visibleMessages.length > 0 || isTyping || showChoices) {
      if (scrollContainerRef.current) {
        // Use scrollHeight safely instead of scrollIntoView which causes parent page jumping
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
    } else {
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    }
  }, [visibleMessages, isTyping, showChoices]);

  const handleChoice = (action: 'reply' | 'ignore' | 'report') => {
    if (!startTime || !level) return;
    
    const reactionTimeMs = Date.now() - startTime;
    const isCorrect = level.correctActions.includes(action);
    
    setLastActionCorrect(isCorrect);
    if (isCorrect) {
      // Base correct points
      let points = 10;
      // Report gives a slight bonus over just ignore, IF report was an allowed correct action
      if (action === 'report' && level.correctActions.includes('report')) points += 5;
      // Quick reaction bonus (under 3 seconds)
      if (reactionTimeMs < 3000) points += 5;
      
      setScore(prev => prev + points);
    }
    
    setGameState('feedback');
  };

  const nextLevel = () => {
    if (currentLevelIndex < 99) {
      const nextIdx = currentLevelIndex + 1;
      setCurrentLevelIndex(nextIdx);
      setGameState('playing');
      saveGameProgress('progress_scam', { level: nextIdx + 1, score });
    }
  };

  if (!level) return <div className="p-8 text-white text-center">Loading connection...</div>;

  return (
    <div className="flex flex-col w-full max-w-md mx-auto pb-24 animate-fadeIn min-h-[420px] max-h-[calc(100dvh-14rem)]">
      
      {/* Header */}
      <div className="flex justify-between items-center mb-4 px-2">
        <button 
          onClick={onBack}
          className="text-slate-400 hover:text-white transition-colors flex items-center gap-1"
        >
          <span className="text-xl">←</span> back
        </button>
        <div className="text-right">
          <span className="bg-slate-800 text-slate-300 px-3 py-1 rounded-full text-xs font-bold mr-2 border border-slate-700">
            Lvl {level.level}
          </span>
          <span className="text-accent font-bold">★ {score}</span>
        </div>
      </div>

      {/* Phone Shell */}
      <div className="flex flex-col flex-1 bg-[#111b21] rounded-3xl border-[6px] border-[#222e35] overflow-hidden shadow-2xl relative">
        
        {/* Chat Header */}
        <div className="bg-[#202c33] px-4 py-3 flex items-center gap-3 z-10 shadow-sm">
          <div className="w-10 h-10 rounded-full bg-slate-600 flex items-center justify-center text-white font-bold text-lg select-none">
            {level.contactAvatar}
          </div>
          <div>
            <h3 className="text-[#e9edef] font-semibold text-base leading-tight">{level.contactName}</h3>
            {isTyping ? (
              <p className="text-[#00a884] text-xs font-medium">typing...</p>
            ) : (
              <p className="text-[#8696a0] text-xs">online</p>
            )}
          </div>
        </div>

        {/* Chat Body */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0b141a] relative" 
             style={{ backgroundImage: 'radial-gradient(circle at center, #111b21 0%, #0b141a 100%)' }}>
          
          <div className="flex justify-center mb-6">
            <span className="bg-[#182229] text-[#8696a0] text-xs px-3 py-1 rounded-lg">Today</span>
          </div>

          {visibleMessages.map((msg) => (
            <div key={msg.id} className="flex flex-col animate-slideInRight">
              {msg.sender === 'scammer' ? (
                <div className="bg-[#202c33] text-[#e9edef] p-3 rounded-lg rounded-tl-none max-w-[85%] self-start shadow-sm mb-1">
                  <p className="text-sm sm:text-base leading-relaxed break-words">{msg.text}</p>
                </div>
              ) : (
                <div className="bg-[#005c4b] text-[#e9edef] p-3 rounded-lg rounded-tr-none flex items-center gap-2 max-w-[85%] self-end shadow-sm mb-1 opacity-90 border border-[#00a884]/30">
                  <span className="text-lg">📎</span>
                  <p className="text-sm font-mono italic">{msg.text}</p>
                </div>
              )}
            </div>
          ))}

          {isTyping && (
            <div className="bg-[#202c33] text-[#8696a0] p-3 rounded-lg rounded-tl-none self-start shadow-sm w-16 mb-2 animate-pulse flex justify-center gap-1">
              <div className="w-2 h-2 bg-[#8696a0] rounded-full"></div>
              <div className="w-2 h-2 bg-[#8696a0] rounded-full"></div>
              <div className="w-2 h-2 bg-[#8696a0] rounded-full"></div>
            </div>
          )}

          <div ref={endOfMessagesRef} />
        </div>

        {/* Choices / Feedback Overlay container */}
        <div className="bg-[#202c33] border-t border-[#313d45] p-4 z-10 min-h-[140px]">
          {gameState === 'playing' ? (
            <div className={`transition-opacity duration-500 ease-in-out flex flex-col gap-3 ${showChoices ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
              <p className="text-center text-[#8696a0] text-xs uppercase tracking-widest font-bold mb-1">How will you respond?</p>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => handleChoice('reply')}
                  className="bg-transparent border border-[#00a884] hover:bg-[#00a884]/10 text-[#00a884] font-bold py-3 rounded-xl transition-colors text-sm"
                >
                  REPLY
                </button>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleChoice('ignore')}
                    className="flex-1 bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white font-bold py-3 rounded-xl transition-colors text-sm"
                  >
                    IGNORE
                  </button>
                  <button 
                    onClick={() => handleChoice('report')}
                    className="flex-1 bg-danger hover:bg-red-500 border border-danger text-white font-bold py-3 rounded-xl transition-colors text-sm shadow-[0_0_15px_rgba(239,68,68,0.3)]"
                  >
                    REPORT
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center animate-fadeIn">
              <h3 className={`text-xl font-bold mb-2 flex items-center gap-2 ${lastActionCorrect ? 'text-[#00a884]' : 'text-danger'}`}>
                {lastActionCorrect ? '✓ Scam Evaded' : '✗ Compromised'}
              </h3>
              <p className="text-[#8696a0] text-sm mb-4 leading-relaxed bg-[#111b21] p-3 rounded-lg border border-[#313d45]">
                <strong className="text-[#e9edef] block mb-1">Analyst Report:</strong>
                {level.explanation}
              </p>
              <button 
                onClick={nextLevel}
                className="w-full bg-[#00a884] hover:bg-[#029072] text-[#111b21] font-bold py-3 rounded-xl transition-colors"
              >
                Proceed to Next Case →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
