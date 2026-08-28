import React, { useEffect, useState } from 'react';
import { CheckCircleIcon, FlagIcon, XCircleIcon } from './Icons';

export interface ToastProps {
  type: 'success' | 'info' | 'error';
  title: string;
  message: string;
  duration?: number;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ 
  type, 
  title, 
  message, 
  duration = 3500,
  onClose 
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => {
        setIsVisible(false);
        onClose();
      }, 250);
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  if (!isVisible) return null;

  const config = {
    success: {
      bgColor: 'bg-emerald-500/15 border-emerald-400/60',
      textColor: 'text-emerald-300',
      icon: <CheckCircleIcon className="w-5 h-5" />
    },
    info: {
      bgColor: 'bg-blue-500/15 border-blue-400/60',
      textColor: 'text-blue-300',
      icon: <FlagIcon className="w-5 h-5" />
    },
    error: {
      bgColor: 'bg-rose-500/15 border-rose-400/60',
      textColor: 'text-rose-300',
      icon: <XCircleIcon className="w-5 h-5" />
    }
  };

  const currentConfig = config[type];

  return (
    <div className={`fixed top-6 right-6 z-50 max-w-xs w-full transition-all duration-300 transform ${
      isExiting ? 'translate-x-full opacity-0' : 'translate-x-0 opacity-100'
    }`}>
      <div className={`px-3 py-2 rounded-xl shadow-xl border ${currentConfig.bgColor} ${currentConfig.textColor} backdrop-blur-sm animate-popIn`}> 
        <div className="flex items-start gap-2.5">
          <div className="flex-shrink-0 mt-0.5">
            {currentConfig.icon}
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-[13px] leading-tight">{title}</h4>
            <p className="text-[11px] mt-0.5 text-slate-300/90">{message}</p>
          </div>
          <button
            onClick={() => {
              setIsExiting(true);
              setTimeout(() => {
                setIsVisible(false);
                onClose();
              }, 250);
            }}
            className="flex-shrink-0 p-1 hover:bg-white/5 rounded-full transition-colors"
            aria-label="Close notification"
          >
            <XCircleIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

// Toast container/manager component
export interface ToastManagerProps {
  toasts: Array<ToastProps & { id: string }>;
  removeToast: (id: string) => void;
}

export const ToastManager: React.FC<ToastManagerProps> = ({ toasts, removeToast }) => {
  return (
    <div className="fixed top-0 right-0 z-50 p-4 space-y-2">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          type={toast.type}
          title={toast.title}
          message={toast.message}
          duration={toast.duration}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
};