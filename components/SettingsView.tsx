import React, { useState, useEffect } from 'react';
import { clearAllGameProgress } from '../services/storageService';

interface SettingsViewProps {
  clearHistory?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ clearHistory }) => {
  // Load settings from local storage or use defaults
  const getInitialSetting = <T,>(key: string, defaultValue: T): T => {
    try {
      const saved = localStorage.getItem(`linkshield_setting_${key}`);
      return saved !== null ? JSON.parse(saved) : defaultValue;
    } catch {
      return defaultValue;
    }
  };

  const [settings, setSettings] = useState({
    realtimeProtection: getInitialSetting('realtimeProtection', true),
    sensitivity: getInitialSetting('sensitivity', 'Medium'),
    heuristic: getInitialSetting('heuristic', true),
    saveHistory: getInitialSetting('saveHistory', true),
  });

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  const handleResetProgress = async () => {
    await clearAllGameProgress();
    setConfirmReset(false);
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 3000);
  };

  const updateSetting = (key: keyof typeof settings, newValue: any) => {
    setSettings(prev => {
      localStorage.setItem(`linkshield_setting_${String(key)}`, JSON.stringify(newValue));
      return { ...prev, [key]: newValue };
    });
  };

  // Save boolean setting whenever it flips
  const toggleSetting = (key: keyof typeof settings) => {
    updateSetting(key, !settings[key]);
  };

  const SettingToggle = ({ label, description, active, onChange }: { label: string; description: string; active: boolean; onChange: () => void }) => (
    <div 
      onClick={onChange}
      className="flex items-center justify-between p-4 mb-3 bg-panel rounded-2xl border border-white/5 shadow-md cursor-pointer hover:bg-slate-800/60 transition-colors"
    >
      <div className="pr-4">
        <h3 className="text-base font-semibold text-white mb-0.5">{label}</h3>
        {description && <p className="text-xs text-gray-400">{description}</p>}
      </div>
      <div className={`w-12 h-6 rounded-full flex items-center p-1 transition-colors duration-300 flex-shrink-0 ${active ? 'bg-success' : 'bg-gray-700'}`}>
        <div className={`w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform duration-300 ${active ? 'translate-x-6' : 'translate-x-0'}`}></div>
      </div>
    </div>
  );

  const SettingSelect = ({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <div className="relative mb-3">
        <div 
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center justify-between p-4 bg-panel rounded-2xl border transition-colors cursor-pointer shadow-md ${isOpen ? 'border-primary/50 bg-slate-800/60' : 'border-white/5 hover:bg-slate-800/60'}`}
        >
          <span className="text-base font-semibold text-white">{label}</span>
          <div className="flex items-center text-primary font-bold text-sm">
            <span>{value}</span>
            <svg className={`w-4 h-4 ml-1.5 opacity-80 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
          </div>
        </div>
        
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
            <div className="absolute right-4 top-14 mt-1 w-48 bg-[#0F172A] border border-white/10 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.8)] z-50 overflow-hidden divide-y divide-white/5 animate-fadeIn">
              {options.map(opt => (
                <div 
                  key={opt} 
                  onClick={() => { onChange(opt); setIsOpen(false); }}
                  className={`px-4 py-3 text-sm cursor-pointer transition-colors ${value === opt ? 'bg-primary/20 text-primary font-bold' : 'text-gray-300 hover:bg-slate-800/80 hover:text-white'}`}
                >
                  {opt}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 animate-fadeIn pb-24 px-2">
      <section>
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 ml-2">App Protection</h2>
        <SettingToggle 
          label="Real-time Protection" 
          description="Analyzes links before you open them" 
          active={settings.realtimeProtection} 
          onChange={() => toggleSetting('realtimeProtection')} 
        />
      </section>

      {/* Scan Configuration */}
      <section>
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 ml-2">Scan Configuration</h2>
        <SettingSelect 
          label="Sensitivity" 
          value={settings.sensitivity} 
          options={['Low', 'Medium', 'High']} 
          onChange={(v) => updateSetting('sensitivity', v)} 
        />
        <SettingToggle 
          label="Heuristic Analysis" 
          description="Use rule-based heuristics to detect unknown threats" 
          active={settings.heuristic} 
          onChange={() => toggleSetting('heuristic')} 
        />
      </section>

      {/* Privacy & Data */}
      <section>
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 ml-2">Privacy & Data</h2>
        <SettingToggle 
          label="Save Scan History" 
          description="Keep a local record of scanned links" 
          active={settings.saveHistory} 
          onChange={() => toggleSetting('saveHistory')} 
        />
        
        <button 
          onClick={clearHistory}
          className="w-full mt-4 p-4 rounded-2xl border border-danger/30 text-danger font-bold tracking-wide uppercase bg-danger/5 hover:bg-danger/10 active:scale-95 transition-all shadow-[0_0_15px_rgba(239,68,68,0.1)] hover:shadow-[0_0_20px_rgba(239,68,68,0.2)]"
        >
          Clear All History
        </button>

        {/* --- GAME RESET SECTION --- */}
        <hr className="my-6 border-white/5" />
        <div className="flex flex-col gap-3">
           <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.2em] ml-2">Security Lab Reset</h3>
           {!confirmReset ? (
              <button 
                onClick={() => setConfirmReset(true)}
                className="w-full p-4 rounded-2xl border border-orange-500/30 text-orange-400 font-black tracking-widest uppercase bg-orange-500/5 hover:bg-orange-500/10 active:scale-95 transition-all group overflow-hidden relative"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-orange-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                RESTART ALL GAMES PROGRESS
              </button>
           ) : (
              <div className="flex gap-2 animate-fadeIn">
                 <button 
                   onClick={handleResetProgress}
                   className="flex-1 p-4 rounded-2xl bg-danger text-white font-black tracking-widest uppercase shadow-2xl shadow-danger/20 active:scale-95 transition-all text-xs"
                 >
                   CONFIRM_RESET
                 </button>
                 <button 
                   onClick={() => setConfirmReset(false)}
                   className="flex-1 p-4 rounded-2xl bg-slate-800 text-slate-400 font-black tracking-widest uppercase border border-white/5 hover:bg-slate-700 active:scale-95 transition-all text-xs"
                 >
                   CANCEL
                 </button>
              </div>
           )}

           {resetSuccess && (
              <div className="p-4 rounded-2xl bg-success/20 border border-success/30 text-success text-center font-black text-[10px] tracking-widest animate-slideUp">
                 SUCCESS // ALL LEVELS SYNCHRONIZED TO 001
              </div>
           )}
           <p className="text-[10px] text-slate-500 text-center uppercase tracking-widest px-4 leading-relaxed">
              WARNING: Action will reset all 100+ levels for all Security Lab games to Level 1. This action cannot be undone.
           </p>
        </div>
      </section>
    </div>
  );
};
