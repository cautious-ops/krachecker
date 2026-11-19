import React from 'react';

const LOGO_URL =
  'https://mwashcyber.co.ke/wp-content/uploads/2026/05/cropped-cropped-mwash-logo-1-150x150.png';

interface BrandWatermarkProps {
  variant?: 'card' | 'page';
}

export const BrandWatermark: React.FC<BrandWatermarkProps> = ({ variant = 'card' }) => {
  if (variant === 'page') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden"
      >
        <img
          src={LOGO_URL}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = '/mwash-logo.png';
          }}
          alt=""
          className="w-64 h-64 sm:w-80 sm:h-80 object-contain opacity-[0.035] dark:opacity-[0.045] grayscale"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0"
    >
      <div className="flex flex-col items-center justify-center rotate-[-12deg] opacity-[0.06] dark:opacity-[0.08]">
        <img
          src={LOGO_URL}
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = '/mwash-logo.png';
          }}
          alt=""
          className="w-36 h-36 sm:w-44 sm:h-44 object-contain"
        />
        <span className="mt-1 text-[10px] font-black uppercase tracking-[0.25em] text-slate-900 dark:text-white">
          MWASH CYBER VERIFIED
        </span>
      </div>
    </div>
  );
};
