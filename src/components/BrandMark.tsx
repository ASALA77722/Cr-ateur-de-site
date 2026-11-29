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
      <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0E121D] border border-white/12 flex items-center justify-center overflow-hidden group-hover:border-indigo-400/45 transition-colors">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/15 via-transparent to-slate-400/5" />
        <svg
          viewBox="0 0 40 40"
          fill="none"
          className="w-5 h-5 sm:w-[22px] sm:h-[22px] relative z-10"
          aria-hidden="true"
        >
          <path
            d="M9 11L20 31L31 11"
            stroke="url(#avRefinedGrad)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14.5 11L20 21.5L25.5 11"
            stroke="#F8FAFC"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.92"
          />
          <circle cx="20" cy="8" r="1.6" fill="#818CF8" />
          <defs>
            <linearGradient
              id="avRefinedGrad"
              x1="9"
              y1="11"
              x2="31"
              y2="31"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#C7D2FE" />
              <stop offset="0.6" stopColor="#6366F1" />
              <stop offset="1" stopColor="#818CF8" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="font-display font-semibold tracking-[0.06em] text-sm sm:text-[15px] text-white leading-none">
          {brandName}
        </span>
        {!compact && (
          <span className="text-[11px] text-slate-400 tracking-wide mt-1 hidden sm:block truncate max-w-[210px] lg:max-w-none">
            {brandTagline}
          </span>
        )}
      </div>
    </div>
  );
};
