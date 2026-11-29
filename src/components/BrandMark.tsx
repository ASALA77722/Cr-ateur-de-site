import React from 'react';
import { usePlatform } from '../context/PlatformContext';

interface BrandMarkProps {
  compact?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ compact = false }) => {
  const { catalog } = usePlatform();
  const { brandName, brandTagline } = catalog.settings;

  return (
    <div className="flex items-center gap-3 group select-none">
      <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0D101B] border border-white/15 flex items-center justify-center shadow-lg shadow-indigo-950/40 overflow-hidden group-hover:border-indigo-400/50 transition-colors">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-transparent to-cyan-400/15 opacity-80" />
        <svg
          viewBox="0 0 40 40"
          fill="none"
          className="w-6 h-6 relative z-10"
          aria-hidden="true"
        >
          <path
            d="M8 10L20 32L32 10"
            stroke="url(#avGrad)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14 10L20 21L26 10"
            stroke="#F8FAFC"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.9"
          />
          <circle cx="20" cy="7.5" r="1.8" fill="#818CF8" />
          <defs>
            <linearGradient id="avGrad" x1="8" y1="10" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop stopColor="#A5B4FC" />
              <stop offset="0.55" stopColor="#6366F1" />
              <stop offset="1" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="font-display font-bold tracking-wider text-sm sm:text-base text-white leading-none">
          {brandName}
        </span>
        {!compact && (
          <span className="text-[10px] sm:text-[11px] text-slate-400 tracking-wide mt-1 hidden sm:block truncate max-w-[200px] lg:max-w-none">
            {brandTagline}
          </span>
        )}
      </div>
    </div>
  );
};
