import React, { useState } from 'react';
import {
  ShieldCheckIcon, EyeIcon, DocumentTextIcon, FlagIcon,
  BrowserIcon, ListBulletIcon, WifiIcon,
  QrCodeIcon, CubeIcon
} from './Icons';
import { CaptureTheFlag } from './CaptureTheFlag';
import { PhishingDetective } from './PhishingDetective';
import { TerminalDefense } from './TerminalDefense';
import { ScamChat } from './ScamChat';
import { MaliciousUrlAnalyzer } from './MaliciousUrlAnalyzer';
import { AppPermissionAnalyzer } from './AppPermissionAnalyzer';
import { WifiAttackSimulator } from './WifiAttackSimulator';
import { QrScamDetector } from './QrScamDetector';
import { FakeApkDetector } from './FakeApkDetector';

type GameColor =
  | 'primary'
  | 'danger'
  | 'success'
  | 'yellow-500'
  | 'blue-500'
  | 'orange-500'
  | 'cyan-500'
  | 'pink-500'
  | 'indigo-500';

interface GameCard {
  id: string;
  title: string;
  desc: string;
  icon: React.ReactElement;
  color: GameColor;
}

const GAME_STYLES: Record<GameColor, {
  glow: string;
  glowHover: string;
  iconBg: string;
  iconBorder: string;
  iconText: string;
  dot: string;
}> = {
  primary: {
    glow: 'bg-primary/5',
    glowHover: 'group-hover:bg-primary/20',
    iconBg: 'bg-primary/10',
    iconBorder: 'border-primary/20',
    iconText: 'text-primary',
    dot: 'bg-primary',
  },
  danger: {
    glow: 'bg-danger/5',
    glowHover: 'group-hover:bg-danger/20',
    iconBg: 'bg-danger/10',
    iconBorder: 'border-danger/20',
    iconText: 'text-danger',
    dot: 'bg-danger',
  },
  success: {
    glow: 'bg-success/5',
    glowHover: 'group-hover:bg-success/20',
    iconBg: 'bg-success/10',
    iconBorder: 'border-success/20',
    iconText: 'text-success',
    dot: 'bg-success',
  },
  'yellow-500': {
    glow: 'bg-yellow-500/5',
    glowHover: 'group-hover:bg-yellow-500/20',
    iconBg: 'bg-yellow-500/10',
    iconBorder: 'border-yellow-500/20',
    iconText: 'text-yellow-500',
    dot: 'bg-yellow-500',
  },
  'blue-500': {
    glow: 'bg-blue-500/5',
    glowHover: 'group-hover:bg-blue-500/20',
    iconBg: 'bg-blue-500/10',
    iconBorder: 'border-blue-500/20',
    iconText: 'text-blue-500',
    dot: 'bg-blue-500',
  },
  'orange-500': {
    glow: 'bg-orange-500/5',
    glowHover: 'group-hover:bg-orange-500/20',
    iconBg: 'bg-orange-500/10',
    iconBorder: 'border-orange-500/20',
    iconText: 'text-orange-500',
    dot: 'bg-orange-500',
  },
  'cyan-500': {
    glow: 'bg-cyan-500/5',
    glowHover: 'group-hover:bg-cyan-500/20',
    iconBg: 'bg-cyan-500/10',
    iconBorder: 'border-cyan-500/20',
    iconText: 'text-cyan-500',
    dot: 'bg-cyan-500',
  },
  'pink-500': {
    glow: 'bg-pink-500/5',
    glowHover: 'group-hover:bg-pink-500/20',
    iconBg: 'bg-pink-500/10',
    iconBorder: 'border-pink-500/20',
    iconText: 'text-pink-500',
    dot: 'bg-pink-500',
  },
  'indigo-500': {
    glow: 'bg-indigo-500/5',
    glowHover: 'group-hover:bg-indigo-500/20',
    iconBg: 'bg-indigo-500/10',
    iconBorder: 'border-indigo-500/20',
    iconText: 'text-indigo-500',
    dot: 'bg-indigo-500',
  },
};

const games: GameCard[] = [
  { id: 'ctf', title: 'Capture The Flag', desc: 'Identify system vulnerabilities in real-world scenarios.', icon: <FlagIcon />, color: 'primary' },
  { id: 'detective', title: 'Phishing Detective', desc: 'Spot fake landing pages and carefully crafted scam emails.', icon: <EyeIcon />, color: 'danger' },
  { id: 'terminal', title: 'Terminal Defense', desc: 'Defend against brute-force attacks in a live terminal.', icon: <ShieldCheckIcon />, color: 'success' },
  { id: 'scamchat', title: 'Scam Chat Simulator', desc: 'Navigate social engineering chat scenarios.', icon: <DocumentTextIcon />, color: 'yellow-500' },
  { id: 'url', title: 'URL Analyzer', desc: 'Deep-dive into malicious URLs and homograph attacks.', icon: <BrowserIcon />, color: 'blue-500' },
  { id: 'permission', title: 'Permission Guard', desc: 'Analyze app permission risks and privacy abuse.', icon: <ListBulletIcon />, color: 'orange-500' },
  { id: 'wifi', title: 'WiFi Simulator', desc: 'Detect Evil Twin hotspots and MITM attacks.', icon: <WifiIcon />, color: 'cyan-500' },
  { id: 'qr', title: 'QR Scam Detector', desc: 'Scan and identify malicious payment and redirect QRs.', icon: <QrCodeIcon />, color: 'pink-500' },
  { id: 'apk', title: 'Fake APK Detector', desc: 'Identify modded APKs and fake application metadata.', icon: <CubeIcon />, color: 'indigo-500' },
];

const GameShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="w-full min-h-0 flex-1 overflow-y-auto scrollbar-hide">
    {children}
  </div>
);

export const GamesView: React.FC = () => {
  const [activeGame, setActiveGame] = useState<string | null>(null);

  const backToHub = () => setActiveGame(null);

  if (activeGame === 'ctf') return <GameShell><CaptureTheFlag onBack={backToHub} /></GameShell>;
  if (activeGame === 'detective') return <GameShell><PhishingDetective onBack={backToHub} /></GameShell>;
  if (activeGame === 'terminal') return <GameShell><TerminalDefense onBack={backToHub} /></GameShell>;
  if (activeGame === 'scamchat') return <GameShell><ScamChat onBack={backToHub} /></GameShell>;
  if (activeGame === 'url') return <GameShell><MaliciousUrlAnalyzer onBack={backToHub} /></GameShell>;
  if (activeGame === 'permission') return <GameShell><AppPermissionAnalyzer onBack={backToHub} /></GameShell>;
  if (activeGame === 'wifi') return <GameShell><WifiAttackSimulator onBack={backToHub} /></GameShell>;
  if (activeGame === 'qr') return <GameShell><QrScamDetector onBack={backToHub} /></GameShell>;
  if (activeGame === 'apk') return <GameShell><FakeApkDetector onBack={backToHub} /></GameShell>;

  return (
    <div className="flex flex-col w-full flex-1 min-h-0 pb-24 overflow-y-auto animate-fadeIn">
      <div className="flex flex-col items-center justify-center p-6 sm:p-8 text-center mt-2 mb-6 bg-slate-900/40 backdrop-blur-md rounded-[32px] border border-white/10 shadow-2xl relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10 opacity-50 group-hover:opacity-70 transition-opacity" />
        <div className="relative z-10">
          <h1 className="text-3xl sm:text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-primary via-white/90 to-accent mb-3 tracking-tighter">
            SECURITY LAB
          </h1>
          <p className="text-secondary max-w-md leading-relaxed font-medium text-sm sm:text-base">
            Advanced Cybersecurity Simulation Environment. Select a module to begin your tactical training.
          </p>
        </div>
        <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-primary/20 rounded-full blur-3xl" />
        <div className="absolute -top-10 -left-10 w-40 h-40 bg-accent/20 rounded-full blur-3xl" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        {games.map((game) => {
          const style = GAME_STYLES[game.color];
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => setActiveGame(game.id)}
              className="group relative bg-[#111827]/80 backdrop-blur-xl border border-white/5 rounded-3xl p-6 flex flex-col items-center text-center cursor-pointer hover:border-primary/50 transition-all duration-500 shadow-xl overflow-hidden"
            >
              <div className={`absolute top-0 right-0 w-24 h-24 ${style.glow} ${style.glowHover} rounded-full -mr-10 -mt-10 blur-2xl transition-all duration-500`} />

              <div className={`w-16 h-16 ${style.iconBg} rounded-2xl mb-5 flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 border ${style.iconBorder}`}>
                {React.cloneElement(game.icon, { className: `w-8 h-8 ${style.iconText}` })}
              </div>

              <h3 className="text-xl font-bold text-white mb-2 group-hover:text-primary transition-colors w-full text-center">{game.title}</h3>
              <p className="text-sm text-secondary line-clamp-2 px-2 w-full text-center">{game.desc}</p>

              <div className="mt-5 flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#6B7280] bg-white/5 px-3 py-1 rounded-full border border-white/5 group-hover:border-primary/30 group-hover:text-primary transition-all">
                  Level 100+
                </span>
                <span className={`w-2 h-2 rounded-full ${style.dot} animate-pulse`} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
