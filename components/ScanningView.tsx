import React, { useEffect, useRef } from 'react';

interface ScanningViewProps {
  progress: number;
  activeStep: number;
  currentTechnique: string;
  onCancel: () => void;
}

// ── Layer config ─────────────────────────────────────────────────────────────
const LAYERS = [
  { id: 1, label: 'URL STRUCTURE ANALYSIS' },
  { id: 2, label: 'THREAT INTELLIGENCE SCAN' },
  { id: 3, label: 'CONTENT DEEP SCAN' },
  { id: 4, label: 'RISK ENGINE COMPUTE' },
];

// ── Background column config (computed once at module load) ───────────────────
const CHARS = '01ABCDEFabcdef<>/\\{}[]#!';
const NUM_COLS = 12;
const CHARS_PER_COL = 130; // ~200vh worth on mobile

function buildColumn(seed: number): string {
  let s = '';
  for (let i = 0; i < CHARS_PER_COL; i++) {
    s += CHARS[(seed * 7919 + i * 6271) % CHARS.length] + '\n';
  }
  return s;
}

const COL_DATA = Array.from({ length: NUM_COLS }, (_, i) => ({
  left: `${Math.round((i / NUM_COLS) * 100)}%`,
  text: buildColumn(i * 31 + 17),
  duration: 3 + (i % 5),          // 3 – 7 s
  delay: -(i * 0.55),             // stagger start
  opacity: 0.08 + (i % 4) * 0.02, // 0.08 – 0.14
}));

// ── Helpers ───────────────────────────────────────────────────────────────────
function doneLine(label: string): [string, string] {
  const prefix = '  ' + label;
  const dots = '.'.repeat(Math.max(3, 36 - prefix.length));
  return [prefix, dots];
}

const TYPING_MS = 40;

// ── Component ─────────────────────────────────────────────────────────────────
export const ScanningView: React.FC<ScanningViewProps> = ({
  activeStep,
  onCancel,
}) => {
  // Single RAF loop for typing effect
  const rafRef    = useRef(0);
  const lastTRef  = useRef(0);
  const revealRef = useRef(0);

  useEffect(() => {
    if (activeStep < 1 || activeStep > LAYERS.length) return;
    const layer = LAYERS.find(l => l.id === activeStep);
    if (!layer) return;

    const full = '> ' + layer.label + '...';
    revealRef.current = 0;
    lastTRef.current  = 0;

    const loop = (ts: number) => {
      if (!lastTRef.current) lastTRef.current = ts;
      if (ts - lastTRef.current >= TYPING_MS) {
        lastTRef.current  = ts;
        revealRef.current = Math.min(revealRef.current + 1, full.length);
        const el = document.getElementById('ls-typing');
        if (el) el.textContent = full.slice(0, revealRef.current);
        if (revealRef.current >= full.length) return; // done — no more RAF
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [activeStep]);

  // Elapsed timer — direct DOM, zero re-renders
  const elRef      = useRef<HTMLSpanElement>(null);
  const startRef   = useRef(Date.now());
  const elRafRef   = useRef(0);

  useEffect(() => {
    startRef.current = Date.now();
    const tick = () => {
      if (elRef.current) {
        elRef.current.textContent =
          ((Date.now() - startRef.current) / 1000).toFixed(1) + 's';
      }
      elRafRef.current = requestAnimationFrame(tick);
    };
    elRafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(elRafRef.current);
  }, []);

  return (
    <div style={ROOT}>

      {/* ── CSS (keyframes only) ─────────────────────────────────────── */}
      <style>{`
        @keyframes ls-fall {
          from { transform: translateY(-100vh); }
          to   { transform: translateY(200vh);  }
        }
        @keyframes ls-blink {
          0%,100% { opacity: 1; }
          50%     { opacity: 0; }
        }
      `}</style>

      {/* ── Background: 12 falling columns ───────────────────────────── */}
      {COL_DATA.map((col, i) => (
        <div
          key={i}
          aria-hidden="true"
          style={{
            position:       'fixed',
            top:            '-100vh',
            left:           col.left,
            width:          '8.34%',
            height:         '200vh',
            color:          '#00ff41',
            fontSize:       11,
            lineHeight:     '14px',
            whiteSpace:     'pre',
            opacity:        col.opacity,
            willChange:     'transform',
            pointerEvents:  'none',
            zIndex:         0,
            userSelect:     'none',
            animationName:            'ls-fall',
            animationDuration:        `${col.duration}s`,
            animationDelay:           `${col.delay}s`,
            animationTimingFunction:  'linear',
            animationIterationCount:  'infinite',
          }}
        >
          {col.text}
        </div>
      ))}

      {/* ── Foreground terminal ───────────────────────────────────────── */}
      <div style={FG}>

        {/* Header */}
        <div style={HDR_LINE}>{'> LINKSHIELD v2.0'}</div>
        <div style={HDR_SUB}>THREAT ANALYSIS INITIATED</div>
        <div style={DIVIDER}>{'─'.repeat(28)}</div>

        {/* Layers */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {LAYERS.map(layer => {
            const isCompleted = activeStep > layer.id;
            const isActive    = activeStep === layer.id;

            if (isCompleted) {
              const [prefix, dots] = doneLine(layer.label);
              return (
                <div key={layer.id} style={LAYER_DONE}>
                  <span style={{ color: '#005a1a' }}>{prefix}</span>
                  <span style={{ color: '#003d0f' }}>{dots}</span>
                  <span style={{ color: '#00ff41', fontWeight: 'bold' }}>[OK]</span>
                </div>
              );
            }

            if (isActive) {
              return (
                <div key={layer.id} style={LAYER_ACTIVE}>
                  {/* id must be stable per mount — safe since only one active layer */}
                  <span id="ls-typing" />
                  <span style={CURSOR}>█</span>
                </div>
              );
            }

            return null; // pending — show nothing
          })}
        </div>

        {/* Elapsed */}
        <div style={ELAPSED_ROW}>
          {'ELAPSED: '}
          <span ref={elRef} style={{ color: '#005a1a' }}>{'0.0s'}</span>
        </div>

        <div style={{ flex: 1 }} />

        {/* Cancel */}
        <button onClick={onCancel} style={CANCEL_BTN}>
          {'> ABORT SCAN'}
        </button>
      </div>
    </div>
  );
};

// ── Static style objects (defined outside render for zero GC pressure) ────────
const ROOT: React.CSSProperties = {
  position:   'fixed',
  inset:      0,
  background: '#000000',
  overflow:   'hidden',
  fontFamily: "'Courier New', monospace",
};

const FG: React.CSSProperties = {
  position:       'relative',
  zIndex:         10,
  display:        'flex',
  flexDirection:  'column',
  height:         '100vh',
  padding:        '52px 24px 24px',
  color:          '#00ff41',
  boxSizing:      'border-box',
};

const HDR_LINE: React.CSSProperties = {
  fontSize:      11,
  letterSpacing: '0.15em',
  marginBottom:  6,
  color:         '#00ff41',
};

const HDR_SUB: React.CSSProperties = {
  fontSize:      11,
  letterSpacing: '0.10em',
  marginBottom:  10,
  color:         '#00cc33',
};

const DIVIDER: React.CSSProperties = {
  fontSize:      11,
  color:         '#003d0f',
  marginBottom:  22,
};

const LAYER_DONE: React.CSSProperties = {
  fontSize:      13,
  letterSpacing: '0.02em',
};

const LAYER_ACTIVE: React.CSSProperties = {
  fontSize:      13,
  color:         '#00ff41',
  display:       'flex',
  alignItems:    'center',
};

const CURSOR: React.CSSProperties = {
  marginLeft:      2,
  color:           '#00ff41',
  animationName:   'ls-blink',
  animationDuration:       '0.8s',
  animationTimingFunction: 'step-end',
  animationIterationCount: 'infinite',
};

const ELAPSED_ROW: React.CSSProperties = {
  marginTop:     22,
  fontSize:      11,
  color:         '#003d0f',
  letterSpacing: '0.12em',
};

const CANCEL_BTN: React.CSSProperties = {
  width:       '100%',
  height:      56,
  background:  'transparent',
  border:      '1px solid #00ff41',
  color:       '#00ff41',
  fontFamily:  "'Courier New', monospace",
  fontSize:    13,
  letterSpacing: '0.12em',
  cursor:      'pointer',
  borderRadius: 0,
  flexShrink:  0,
};
