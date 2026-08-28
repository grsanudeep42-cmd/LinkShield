import React from 'react';
import { ShieldCheckIcon, CheckCircleIcon, XMarkIcon } from './Icons';

interface ScanningStep {
  id: number;
  label: string;
}

interface ScanningViewProps {
  progress: number;
  activeStep: number;
  currentTechnique: string;
  onCancel: () => void;
}

const STEPS: ScanningStep[] = [
  { id: 1, label: 'Checking URL Structure' },
  { id: 2, label: 'Scanning Threat Intelligence' },
  { id: 3, label: 'Analyzing Content' },
  { id: 4, label: 'Calculating Risk Score' },
];

export const ScanningView: React.FC<ScanningViewProps> = ({ 
  progress, 
  activeStep, 
  currentTechnique,
  onCancel 
}) => {
  // SVG Circle calculations
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-sm mx-auto py-8 animate-fadeIn">
      {/* Title Section */}
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-white mb-2 tracking-tight">Scanning...</h2>
        <p className="text-gray-400 text-sm">Please wait while we analyze the link</p>
      </div>

      {/* Progress Circle Section */}
      <div className="relative flex items-center justify-center mb-12">
        <svg className="w-56 h-56 transform -rotate-90">
          {/* Background Circle */}
          <circle
            cx="112" cy="112" r={radius}
            className="stroke-gray-800/50"
            strokeWidth="10"
            fill="transparent"
          />
          {/* Progress Circle with Gradient */}
          <defs>
            <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6C5CE7" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <circle
            cx="112" cy="112" r={radius}
            stroke="url(#progressGradient)"
            strokeWidth="10"
            fill="transparent"
            strokeDasharray={circumference}
            style={{ 
              strokeDashoffset: offset,
              transition: 'stroke-dashoffset 0.5s ease-out'
            }}
            strokeLinecap="round"
          />
        </svg>

        {/* Center Content */}
        <div className="absolute flex flex-col items-center justify-center">
          <div className="relative mb-2">
            <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full scale-150"></div>
            <ShieldCheckIcon className="w-12 h-12 text-success relative z-10" />
          </div>
          <span className="text-3xl font-bold text-white tabular-nums">{Math.round(progress)}%</span>
        </div>
      </div>

      {/* Techniques / Current Action */}
      <div className="w-full mb-8 text-center px-4">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-panel rounded-full border border-white/5 animate-pulse">
            <div className="w-2 h-2 rounded-full bg-accent animate-ping"></div>
            <span className="text-xs font-medium text-gray-300 uppercase tracking-widest">{currentTechnique}</span>
        </div>
      </div>

      {/* Steps List */}
      <div className="w-full bg-panel/50 border border-white/5 rounded-3xl p-6 mb-10 overflow-hidden backdrop-blur-sm">
        <div className="flex flex-col gap-5">
          {STEPS.map((step) => {
            const isCompleted = activeStep > step.id;
            const isActive = activeStep === step.id;

            return (
              <div 
                key={step.id} 
                className={`flex items-center gap-4 transition-all duration-300 ${
                  isActive ? 'translate-x-1' : ''
                } ${!isActive && !isCompleted ? 'opacity-40' : 'opacity-100'}`}
              >
                <div className="relative flex items-center justify-center">
                  {isCompleted ? (
                    <CheckCircleIcon className="w-6 h-6 text-success animate-popIn" />
                  ) : isActive ? (
                    <div className="w-6 h-6 relative">
                       <div className="absolute inset-0 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
                       <div className="absolute inset-1.5 rounded-full bg-accent/20"></div>
                    </div>
                  ) : (
                    <div className="w-6 h-6 rounded-full border-2 border-gray-700"></div>
                  )}
                </div>
                <span className={`text-[15px] font-medium transition-colors ${
                  isActive ? 'text-white' : isCompleted ? 'text-gray-300' : 'text-gray-500'
                }`}>
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cancel Button */}
      <button
        onClick={onCancel}
        className="w-full py-4 rounded-2xl bg-white/5 border border-white/10 text-white font-semibold hover:bg-white/10 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
      >
        <XMarkIcon className="w-5 h-5 opacity-70" />
        Cancel Scan
      </button>
    </div>
  );
};
