import React, { useState, useMemo } from 'react';
import { ScanResultItem, ScanStatus } from '../types';
// FIX: Import HistoryIcon to be used when the history is empty.
import { CheckCircleIcon, ExclamationTriangleIcon, XCircleIcon, TrashIcon, HistoryIcon } from './Icons';

interface HistoryViewProps {
  history: ScanResultItem[];
}

type FilterType = 'all' | ScanStatus.SAFE | ScanStatus.SUSPICIOUS;
type HistoryMode = 'list' | 'analysis';

export const HistoryView: React.FC<HistoryViewProps> = ({ history }) => {
  const [filter, setFilter] = useState<FilterType>('all');
  const [mode, setMode] = useState<HistoryMode>('list');
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

  const filteredHistory = useMemo(() => {
    if (mode !== 'list') {
      return history;
    }
    if (filter === 'all') {
      return history;
    }
    return history.filter(item => item.status === filter);
  }, [history, filter, mode]);

  const statusConfig = {
    [ScanStatus.SAFE]: {
      icon: <CheckCircleIcon className="w-5 h-5 text-success" />,
      color: 'text-success',
      borderColor: 'border-l-success',
    },
    [ScanStatus.SUSPICIOUS]: {
      icon: <ExclamationTriangleIcon className="w-5 h-5 text-danger" />,
      color: 'text-danger',
      borderColor: 'border-l-danger',
    },
    [ScanStatus.ERROR]: {
      icon: <XCircleIcon className="w-5 h-5 text-yellow-500" />,
      color: 'text-yellow-500',
      borderColor: 'border-l-yellow-500',
    }
  };

  const analysisData = useMemo(() => {
    const total = history.length;
    const highRisk = history.filter(item => item.status === ScanStatus.ERROR).length;
    const suspicious = history.filter(item => item.status === ScanStatus.SUSPICIOUS).length;
    const harmful = highRisk + suspicious;
    const phishingPercentage = total ? (harmful / total) * 100 : 0;

    const monthlyMap: Record<string, { label: string; dateSort: string; total: number; highRisk: number; suspicious: number; items: ScanResultItem[] }> = {};

    history.forEach(item => {
      const d = new Date(item.timestamp);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = `${d.toLocaleString('default', { month: 'short' })} ${d.getFullYear()}`;

      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { label, dateSort: monthKey, total: 0, highRisk: 0, suspicious: 0, items: [] };
      }
      monthlyMap[monthKey].total += 1;
      if (item.status === ScanStatus.ERROR) {
        monthlyMap[monthKey].highRisk += 1;
        monthlyMap[monthKey].items.push(item);
      }
      if (item.status === ScanStatus.SUSPICIOUS) {
        monthlyMap[monthKey].suspicious += 1;
        monthlyMap[monthKey].items.push(item);
      }
    });

    return {
      total,
      highRisk,
      suspicious,
      harmful,
      phishingPercentage: Number(phishingPercentage.toFixed(1)),
      harmfulPerHundred: Number(((harmful / (total || 1)) * 100).toFixed(1)),
      monthly: Object.entries(monthlyMap)
        .sort(([aKey], [bKey]) => bKey.localeCompare(aKey))
        .map(([_, value]) => value),
    };
  }, [history]);

  const FilterButton: React.FC<{
    type: FilterType | 'analysis';
    label: string;
  }> = ({ type, label }) => {
    const selected = type === 'analysis' ? mode === 'analysis' : mode === 'list' && filter === type;
    const onClick = () => {
      if (type === 'analysis') {
        setMode('analysis');
      } else {
        setMode('list');
        setFilter(type as FilterType);
      }
    };

    return (
      <button
        onClick={onClick}
        className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-all transform active:scale-95 ${
          selected
            ? 'bg-primary/20 border-primary/50 text-white shadow-[0_0_10px_rgba(108,92,231,0.2)]'
            : 'bg-panel/50 border-white/5 text-gray-400 hover:bg-panel hover:text-white'
        }`}
      >
        {label}
      </button>
    );
  };

  if (history.length === 0) {
    return (
        <div className="text-center p-12 bg-panel rounded-[24px] border border-white/5 shadow-lg flex flex-col items-center justify-center">
            <div className="w-20 h-20 rounded-full bg-slate-800/50 flex items-center justify-center mb-6 border border-white/5 shadow-inner">
              <HistoryIcon className="w-10 h-10 text-gray-500" />
            </div>
            <h3 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">No Scan History</h3>
            <p className="text-gray-400 mt-3 text-sm">Your scanned links will appear here.</p>
        </div>
    );
  }

  return (
    <div className="w-full flex justify-center items-center flex-col animate-slideUp px-2">
      
      {/* Filters (Scrollable horizontally if needed) */}
      <div className="w-full flex items-center gap-2 mb-6 overflow-x-auto pb-2 custom-scrollbar no-scrollbar">
        <FilterButton type="all" label="All" />
        <FilterButton type={ScanStatus.SAFE} label="Safe" />
        <FilterButton type={ScanStatus.SUSPICIOUS} label="Suspicious" />
        <FilterButton type="analysis" label="Analytics" />
      </div>

      {mode === 'analysis' ? (
        <div className="w-full space-y-5 pb-6">
          <div className="bg-panel p-6 rounded-[24px] border border-white/5 shadow-2xl flex items-center justify-between relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-bl-full blur-2xl transition-all duration-700 group-hover:bg-primary/20"></div>
            
            <div className="flex flex-col gap-5 z-10">
              <div>
                <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-1 shadow-black drop-shadow-md">Security Analytics</h3>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-white">{analysisData.total}</span>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">Total Scans</span>
                </div>
              </div>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-danger drop-shadow-[0_0_10px_rgba(239,68,68,0.5)]">{analysisData.suspicious}</span>
                  <span className="text-[10px] text-danger/80 font-bold uppercase tracking-wider">Threats Found</span>
                </div>
              </div>
            </div>

            <div className="relative w-28 h-28 flex-shrink-0 flex items-center justify-center z-10 mr-2">
              <svg className="w-full h-full transform -rotate-90 filter drop-shadow-[0_0_10px_rgba(239,68,68,0.4)]">
                <circle className="text-white/5" strokeWidth="10" stroke="currentColor" fill="transparent" r="42" cx="56" cy="56" />
                <circle 
                  className="text-danger transition-all duration-1000 ease-out" 
                  strokeWidth="10" 
                  strokeDasharray={2 * Math.PI * 42} 
                  strokeDashoffset={(2 * Math.PI * 42) - (analysisData.phishingPercentage / 100) * (2 * Math.PI * 42)} 
                  strokeLinecap="round" 
                  stroke="currentColor" 
                  fill="transparent" 
                  r="42" 
                  cx="56" 
                  cy="56" 
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-black text-white drop-shadow-md">{analysisData.phishingPercentage}%</span>
                  <span className="text-[7px] text-gray-400 font-bold tracking-widest uppercase mt-0.5">Phishing</span>
              </div>
            </div>
          </div>

          <div className="bg-panel p-6 rounded-[24px] border border-white/5 shadow-xl">
            <h3 className="text-[11px] font-bold mb-5 text-gray-400 uppercase tracking-widest">Monthly Trends</h3>
            {analysisData.monthly.length === 0 ? (
              <p className="text-gray-500 text-sm italic">No data available.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {analysisData.monthly.map((item) => (
                  <div key={item.dateSort} className="rounded-2xl bg-slate-900/50 border border-white/5 overflow-hidden transition-all duration-300 hover:border-white/10 hover:shadow-[0_4px_20px_rgba(0,0,0,0.5)]">
                    <div className="p-4 flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="font-extrabold text-[15px] text-white tracking-wide">{item.label}</span>
                        <div className="flex gap-4 mt-1.5">
                           <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">TTL: <span className="text-gray-300">{item.total}</span></span>
                           <span className={`text-[10px] font-bold uppercase tracking-wider ${item.suspicious > 0 ? 'text-danger drop-shadow-[0_0_5px_rgba(239,68,68,0.5)]' : 'text-gray-500'}`}>
                             WRN: <span className={item.suspicious > 0 ? 'text-white' : 'text-gray-500'}>{item.suspicious}</span>
                           </span>
                        </div>
                      </div>
                      {(item.highRisk > 0 || item.suspicious > 0) && (
                        <button 
                          onClick={() => setExpandedMonth(expandedMonth === item.dateSort ? null : item.dateSort)}
                          className={`text-[9px] px-3 py-2 rounded-xl font-black tracking-widest uppercase transition-all duration-300 ${
                            expandedMonth === item.dateSort 
                              ? 'bg-white/10 text-white' 
                              : 'bg-primary/20 text-primary hover:bg-primary/30 hover:text-white shadow-[0_0_10px_rgba(108,92,231,0.2)]'
                          }`}
                        >
                          {expandedMonth === item.dateSort ? 'Hide Details' : 'View Logs'}
                        </button>
                      )}
                    </div>
                    {expandedMonth === item.dateSort && item.items.length > 0 && (
                      <div className="border-t border-white/5 bg-[#060B19]/80 p-3 max-h-80 overflow-y-auto custom-scrollbar">
                        <div className="flex flex-col gap-2.5 items-end">
                          {item.items.map(unsafeLink => (
                            <div key={unsafeLink.id} className="w-[95%] bg-panel rounded-xl p-3.5 border-l-2 border-l-danger border border-white/5 flex flex-col gap-1.5 relative overflow-hidden group hover:-translate-x-1 transition-transform cursor-default">
                              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-danger/10 to-transparent opacity-60 rounded-bl-full pointer-events-none transition-opacity group-hover:opacity-100"></div>
                              <span className={`text-[9px] font-black uppercase tracking-widest ${unsafeLink.status === ScanStatus.SAFE ? 'text-success' : 'text-danger shadow-danger drop-shadow-md'}`}>
                                {unsafeLink.status}
                              </span>
                              <p className="font-mono text-[11px] text-gray-200 break-all z-10 leading-relaxed pr-2">{unsafeLink.url}</p>
                              <span className="text-gray-500 font-bold text-[9px] mt-1 z-10 tracking-wide">
                                {new Date(unsafeLink.timestamp).toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <ul className="w-full space-y-3 pb-4">
        {filteredHistory.map((item) => {
          const config = statusConfig[item.status];
          const isSafe = item.status === ScanStatus.SAFE;
          return (
            <li
              key={item.id}
              className="bg-panel rounded-2xl p-4 border border-white/5 flex flex-col gap-3 shadow-md transition-transform hover:-translate-y-1"
            >
              <div className="flex justify-between items-start gap-4">
                  <p className="font-medium text-sm text-white break-all">{item.url}</p>
                  <div className={`p-2 rounded-xl flex-shrink-0 ${isSafe ? 'bg-success/20 text-success shadow-[0_0_10px_rgba(16,185,129,0.3)]' : 'bg-danger/20 text-danger shadow-[0_0_10px_rgba(239,68,68,0.3)]'}`}>
                    {config.icon}
                  </div>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className={`font-semibold ${isSafe ? 'text-success' : 'text-danger'}`}>
                  {item.status}
                </span>
                <span className="text-gray-500 font-medium">
                  {new Date(item.timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </li>
          );
        })}
        {filteredHistory.length === 0 && (
            <div className="text-center py-12 text-gray-500 flex flex-col items-center">
                <HistoryIcon className="w-8 h-8 opacity-20 mb-3" />
                <p className="text-sm font-medium">No links match this filter.</p>
            </div>
        )}
      </ul>
      )}
    </div>
  );
};