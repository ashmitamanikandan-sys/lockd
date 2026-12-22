import React from 'react';

interface OpticalStarNodeProps {
  size?: number;
  variant?: 'bright' | 'champagne' | 'teal' | 'dim';
  className?: string;
}

/**
 * Renders a razor-sharp photographic diffraction star point (diagonal 4-point X-flare)
 * matching the optical instrument aesthetic of the celestial reference.
 */
export const OpticalStarNode: React.FC<OpticalStarNodeProps> = ({
  size = 18,
  variant = 'champagne',
  className = '',
}) => {
  const coreColor =
    variant === 'dim'
      ? 'rgba(156,163,175,0.45)'
      : variant === 'teal'
      ? '#E4F0F0'
      : '#FFFFFF';

  const rayColor =
    variant === 'dim'
      ? 'rgba(156,163,175,0.22)'
      : variant === 'teal'
      ? 'rgba(134,168,170,0.72)'
      : variant === 'bright'
      ? 'rgba(242,229,206,0.92)'
      : 'rgba(223,201,166,0.78)';

  const haloOpacity = variant === 'dim' ? 0.12 : variant === 'bright' ? 0.42 : 0.26;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={`shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <radialGradient id={`halo-${variant}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={coreColor} stopOpacity={haloOpacity * 2} />
          <stop offset="45%" stopColor={rayColor} stopOpacity={haloOpacity} />
          <stop offset="100%" stopColor="transparent" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="11" fill={`url(#halo-${variant})`} />
      {/* Diagonal X diffraction spikes */}
      <line
        x1="4.5"
        y1="4.5"
        x2="27.5"
        y2="27.5"
        stroke={rayColor}
        strokeWidth={variant === 'dim' ? '0.6' : '0.95'}
        strokeLinecap="round"
      />
      <line
        x1="27.5"
        y1="4.5"
        x2="4.5"
        y2="27.5"
        stroke={rayColor}
        strokeWidth={variant === 'dim' ? '0.6' : '0.95'}
        strokeLinecap="round"
      />
      <circle
        cx="16"
        cy="16"
        r={variant === 'dim' ? 1.5 : variant === 'bright' ? 2.6 : 2.1}
        fill={coreColor}
      />
    </svg>
  );
};
