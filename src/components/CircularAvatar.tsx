import React, { useEffect, useState } from 'react';

export type CircularAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type CircularAvatarRing = 'accent' | 'amber' | 'emerald' | 'neutral' | 'none';

interface CircularAvatarProps {
  src?: string | null;
  alt: string;
  fallbackText?: string;
  size?: CircularAvatarSize;
  ringTone?: CircularAvatarRing;
  animatedPulse?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<CircularAvatarSize, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-20 h-20 text-xl',
  '2xl': 'w-24 h-24 sm:w-28 sm:h-28 text-2xl sm:text-3xl',
};

const RING_CLASSES: Record<CircularAvatarRing, string> = {
  accent: 'ring-2 ring-tm-accent/85',
  amber: 'ring-2 ring-amber-400/90',
  emerald: 'ring-2 ring-emerald-400/90',
  neutral: 'ring-2 ring-tm-border',
  none: '',
};

function getInitials(label: string): string {
  const parts = (label || 'TM').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

/**
 * Enforces a strict circular mask (aspect-square + rounded-full + overflow-hidden)
 * with optional inset/outer safe padding so avatars and brand emblems never clip
 * or overflow inside container corners on any viewport.
 */
export const CircularAvatar: React.FC<CircularAvatarProps> = ({
  src,
  alt,
  fallbackText,
  size = 'md',
  ringTone = 'accent',
  animatedPulse = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const cleanSrc = typeof src === 'string' && src.trim().length > 0 ? src.trim() : null;
  const showImage = Boolean(cleanSrc) && !imgFailed;
  const initials = getInitials(fallbackText || alt);

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 p-1 ${className}`}
    >
      {animatedPulse && (
        <span
          aria-hidden="true"
          className="absolute inset-0.5 rounded-full border-2 border-emerald-400/65 animate-ping pointer-events-none"
        />
      )}
      <div
        className={`relative aspect-square rounded-full overflow-hidden bg-tm-surface-alt flex items-center justify-center shadow-md select-none ${SIZE_CLASSES[size]} ${RING_CLASSES[ringTone]}`}
      >
        {showImage ? (
          <img
            src={cleanSrc!}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center rounded-full block"
          />
        ) : (
          <span className="font-black tracking-tight text-tm-accent uppercase">
            {initials}
          </span>
        )}
      </div>
    </div>
  );
};
