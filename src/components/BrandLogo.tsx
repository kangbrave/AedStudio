import React, { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
  subtitle,
  className = ''
}) => {
  const uid = useId().replace(/:/g, '');

  const sizeConfig = {
    sm: {
      box: 'w-8 h-8 rounded-lg',
      svg: 'w-8 h-8',
      text: 'text-base',
      gap: 'gap-2.5'
    },
    md: {
      box: 'w-9 h-9 rounded-xl',
      svg: 'w-9 h-9',
      text: 'text-lg',
      gap: 'gap-2.5'
    },
    lg: {
      box: 'w-11 h-11 rounded-xl',
      svg: 'w-11 h-11',
      text: 'text-xl sm:text-2xl',
      gap: 'gap-3'
    }
  }[size];

  return (
    <div className={`inline-flex items-center ${sizeConfig.gap} select-none ${className}`}>
      <div
        className={`relative ${sizeConfig.box} shrink-0 flex items-center justify-center bg-[#070e20] border border-slate-900/10 dark:border-sky-400/25 overflow-hidden transition-colors`}
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={sizeConfig.svg}
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`aed-bg-${uid}`}
              x1="0"
              y1="0"
              x2="64"
              y2="64"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#0c1730" />
              <stop offset="100%" stopColor="#040814" />
            </linearGradient>
            <linearGradient
              id={`aed-apex-${uid}`}
              x1="16"
              y1="14"
              x2="48"
              y2="50"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="60%" stopColor="#bae6fd" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient
              id={`aed-wave-${uid}`}
              x1="18"
              y1="36"
              x2="46"
              y2="36"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="64" height="64" fill={`url(#aed-bg-${uid})`} />

          <path
            d="M32 14.5L17.5 48.5H24.4L32 29.4L39.6 48.5H46.5L32 14.5Z"
            fill={`url(#aed-apex-${uid})`}
          />

          <rect
            x="23"
            y="37.5"
            width="18"
            height="4"
            rx="2"
            fill={`url(#aed-wave-${uid})`}
          />
        </svg>
      </div>

      {showWordmark && (
        <div className="flex flex-col text-left leading-none">
          <span
            className={`${sizeConfig.text} font-bold tracking-tight text-slate-900 dark:text-slate-50`}
            style={{ fontFamily: "'Outfit', system-ui, sans-serif" }}
          >
            Aed{' '}
            <span className="font-semibold text-sky-600 dark:text-sky-400">Studio</span>
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tracking-normal mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
