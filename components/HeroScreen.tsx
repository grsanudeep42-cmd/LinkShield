import React, { useEffect, useState } from 'react';
import { ShieldCheckIcon } from './Icons';

interface HeroScreenProps {
  onComplete: () => void;
}

export const HeroScreen: React.FC<HeroScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    // Simulate loading progress
    const duration = 2000; // 2 seconds to load
    const intervalTime = 20;
    const steps = duration / intervalTime;
    let currentStep = 0;

    const timer = setInterval(() => {
      currentStep++;
      const newProgress = Math.min((currentStep / steps) * 100, 100);
      setProgress(newProgress);

      if (currentStep >= steps) {
        clearInterval(timer);
        // Start fade out
        setIsFadingOut(true);
        // Wait for fade out animation to finish before calling onComplete
        setTimeout(() => {
          onComplete();
        }, 500); // 500ms fade out duration
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [onComplete]);

  return (
    <div 
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-500 ease-in-out ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background: 'linear-gradient(to bottom right, #0B132B, #1C2541, #0F172A)'
      }}
    >
      <div className="flex flex-col items-center animate-popIn">
        {/* Glowing Shield Icon */}
        <div className="relative mb-6">
          <div className="absolute inset-0 bg-primary opacity-30 blur-2xl rounded-full animate-pulse"></div>
          <ShieldCheckIcon className="w-24 h-24 text-primary relative z-10 drop-shadow-[0_0_15px_rgba(14,165,164,0.5)]" />
        </div>

        {/* Title */}
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white mb-2">
          Link<span className="text-primary">Shield</span>
        </h1>

        {/* Subtitle */}
        <p className="text-lg sm:text-xl font-medium text-gray-300 mb-1">
          Smart. Fast. Secure.
        </p>
        
        {/* Description */}
        <p className="text-sm sm:text-base text-gray-400 mb-16 text-center max-w-xs">
          Stay protected from malicious links.
        </p>

        {/* Progress indicator */}
        <div className="w-64 max-w-[80vw] flex flex-col items-center mt-8">
          <div className="w-full h-1 bg-gray-800 rounded-full overflow-hidden mb-3">
            <div 
              className="h-full bg-primary transition-all duration-100 ease-linear shadow-[0_0_8px_rgba(14,165,164,0.8)]"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <p className="text-xs text-gray-500 tracking-wider">
            Initializing security engine...
          </p>
        </div>
      </div>
    </div>
  );
};
