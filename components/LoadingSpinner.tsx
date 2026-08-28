
import React from 'react';

interface LoadingSpinnerProps {
  message?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message = "Analyzing link..." }) => {
  return (
    <div className="flex flex-col items-center justify-center gap-4 my-8">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      <p className="text-lg font-semibold text-primary">{message}</p>
    </div>
  );
};