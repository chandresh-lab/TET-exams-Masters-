import React, { useId } from 'react';

interface AaravBrandLogoProps {
  variant?: 'icon' | 'compact' | 'full';
  className?: string;
}

export const AaravBrandLogo: React.FC<AaravBrandLogoProps> = ({
  variant = 'full',
  className = '',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgGradId = `aaravCircleBg_${uid}`;
  const goldGradId = `aaravCircleGold_${uid}`;

  const iconSvg = (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgGradId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="55%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={goldGradId} x1="16" y1="14" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>

      {/* Circular Emblem Badge */}
      <circle cx="32" cy="32" r="30" fill={`url(#${bgGradId})`} />
      <circle
        cx="32"
        cy="32"
        r="28.25"
        stroke={`url(#${goldGradId})`}
        strokeOpacity="0.85"
        strokeWidth="2"
      />

      {/* Tech Circuit Nodes (IT Solutions) */}
      <circle cx="15" cy="24" r="2" fill="#38BDF8" />
      <circle cx="49" cy="24" r="2" fill="#38BDF8" />
      <path
        d="M17 24H21.5M42.5 24H47"
        stroke="#38BDF8"
        strokeOpacity="0.7"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Graduation Cap Top */}
      <path
        d="M32 12L46 18.2L32 24.4L18 18.2L32 12Z"
        fill={`url(#${goldGradId})`}
        stroke="#FFFFFF"
        strokeOpacity="0.9"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M43 19.8V26" stroke="#FDE047" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="43" cy="27.3" r="1.8" fill="#FDE047" />

      {/* Stylized 'A' Peak */}
      <path
        d="M21.5 46.5L32 25.5L42.5 46.5"
        stroke="#FFFFFF"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25.5 39.5H38.5"
        stroke={`url(#${goldGradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Open Pages Base Ribbon */}
      <path
        d="M18 49.5C22.5 47.4 27 47.9 32 51C37 47.9 41.5 47.4 46 49.5"
        stroke="#38BDF8"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  );

  if (variant === 'icon') {
    return (
      <div
        className={`inline-flex items-center justify-center aspect-square rounded-full overflow-hidden border-2 border-amber-400/85 shadow-md shrink-0 ${className}`}
      >
        {iconSvg}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
        <div className="w-9 h-9 aspect-square rounded-full overflow-hidden border-2 border-amber-400/85 shadow-md shrink-0">
          {iconSvg}
        </div>
        <div className="leading-tight text-left">
          <p className="text-xs font-black tracking-tight text-tm-text whitespace-nowrap">
            Aarav IT Solutions
          </p>
          <p className="text-[10px] font-bold text-tm-accent tracking-wide whitespace-nowrap">
            TET Master Apps
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <div className="w-11 h-11 aspect-square rounded-full overflow-hidden border-2 border-amber-400/85 shadow-md shadow-blue-600/20 shrink-0">
        {iconSvg}
      </div>
      <div className="leading-tight text-left">
        <div className="flex items-center gap-1.5">
          <span className="text-sm sm:text-base font-black tracking-tight text-tm-text whitespace-nowrap">
            Aarav IT Solutions
          </span>
        </div>
        <p className="text-[10px] sm:text-[11px] font-extrabold text-tm-accent tracking-wide whitespace-nowrap">
          TET Master Apps · UPTET &amp; CTET
        </p>
      </div>
    </div>
  );
};
