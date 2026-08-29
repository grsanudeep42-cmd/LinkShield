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

// Circle geometry — 160px container
const SVG_SIZE = 160;
const STROKE_WIDTH = 10;
const RADIUS = (SVG_SIZE - STROKE_WIDTH) / 2 - 4; // 66
const CENTER = SVG_SIZE / 2;                        // 80
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const ScanningView: React.FC<ScanningViewProps> = ({
  progress,
  activeStep,
  currentTechnique,
  onCancel,
}) => {
  const offset = CIRCUMFERENCE - (Math.min(100, Math.max(0, progress)) / 100) * CIRCUMFERENCE;

  return (
    <div className="flex flex-col items-center w-full max-w-sm mx-auto px-5 py-8 animate-fadeIn">

      {/* ── Title ───────────────────────────────────────────────────────────── */}
      <div className="text-center mb-7">
        <h2 className="text-2xl font-bold text-white mb-1 tracking-tight">Scanning…</h2>
        <p className="text-sm text-gray-500">Analyzing link for threats</p>
      </div>

      {/* ── Progress Circle with radial glow ─────────────────────────────── */}
      <div className="relative flex items-center justify-center mb-7">
        {/* Radial gradient backdrop */}
        <div
          className="absolute rounded-full pointer-events-none"
          style={{
            width: 220,
            height: 220,
            background:
              'radial-gradient(circle, rgba(108,92,231,0.20) 0%, rgba(108,92,231,0.06) 55%, transparent 75%)',
          }}
        />

        {/* SVG ring */}
        <svg
          width={SVG_SIZE}
          height={SVG_SIZE}
          style={{ transform: 'rotate(-90deg)' }}
          className="relative z-10"
        >
          <defs>
            <linearGradient id="pgGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6C5CE7" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          {/* Track */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="transparent"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth={STROKE_WIDTH}
          />
          {/* Arc */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="transparent"
            stroke="url(#pgGrad)"
            strokeWidth={STROKE_WIDTH}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.5s ease-out' }}
          />
        </svg>

        {/* Center content */}
        <div className="absolute z-20 flex flex-col items-center justify-center gap-1">
          <div className="relative">
            <div className="absolute inset-0 bg-primary/25 blur-lg rounded-full scale-[1.6]" />
            <ShieldCheckIcon className="w-9 h-9 text-success relative z-10" />
          </div>
          <span className="text-[28px] font-bold text-white tabular-nums leading-none">
            {Math.round(progress)}%
          </span>
        </div>
      </div>

      {/* ── Active technique label ────────────────────────────────────────── */}
      <div className="w-full mb-5 flex justify-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-panel rounded-full border border-white/5">
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-ping flex-shrink-0" />
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-[0.12em]">
            {currentTechnique}
          </span>
        </div>
      </div>

      {/* ── Step cards ───────────────────────────────────────────────────── */}
      <div className="w-full flex flex-col gap-2 mb-8">
        {STEPS.map((step) => {
          const isCompleted = activeStep > step.id;
          const isActive = activeStep === step.id;
          const isPending = !isCompleted && !isActive;

          return (
            <div
              key={step.id}
              className={`
                flex items-center gap-4 px-4 rounded-2xl border
                transition-all duration-300
                ${isActive
                  ? 'bg-accent/10 border-accent/30 shadow-[0_0_18px_rgba(108,92,231,0.22)]'
                  : isCompleted
                  ? 'bg-white/[0.04] border-white/[0.06]'
                  : 'bg-transparent border-white/[0.04]'
                }
                ${isPending ? 'opacity-40' : 'opacity-100'}
              `}
              style={{ minHeight: 48 }}
            >
              {/* Status icon */}
              <div className="flex-shrink-0 w-5 h-5 flex items-center justify-center">
                {isCompleted ? (
                  <CheckCircleIcon className="w-5 h-5 text-success" />
                ) : isActive ? (
                  <div className="w-5 h-5 relative">
                    <div className="absolute inset-0 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                    <div className="absolute inset-[3px] rounded-full bg-accent/25" />
                  </div>
                ) : (
                  <div className="w-5 h-5 rounded-full border-2 border-gray-700" />
                )}
              </div>

              {/* Label */}
              <span
                className={`
                  text-[16px] font-medium flex-1 transition-colors
                  ${isActive ? 'text-white' : isCompleted ? 'text-gray-300' : 'text-gray-500'}
                `}
              >
                {step.label}
              </span>

              {/* Active pulse dot */}
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse flex-shrink-0" />
              )}
            </div>
          );
        })}
      </div>

      {/* ── Cancel button ────────────────────────────────────────────────── */}
      <button
        onClick={onCancel}
        className="w-full bg-white/[0.05] border border-white/10 text-white font-semibold
                   rounded-2xl flex items-center justify-center gap-2
                   hover:bg-white/10 active:scale-[0.98] transition-all"
        style={{ height: 56 }}
      >
        <XMarkIcon className="w-5 h-5 opacity-60" />
        Cancel Scan
      </button>
    </div>
  );
};
