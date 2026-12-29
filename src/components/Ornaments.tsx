import type { CSSProperties } from 'react';

export function BrandMark({ size = 38, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`brand-mark ${className}`}
    >
      <defs>
        <linearGradient id="ktb-gold" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E8C766" />
          <stop offset="0.45" stopColor="#C99A2E" />
          <stop offset="1" stopColor="#8A6318" />
        </linearGradient>
        <linearGradient id="ktb-wine" x1="24" y1="18" x2="24" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8E3A4E" />
          <stop offset="1" stopColor="#5A2230" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22.2" stroke="url(#ktb-gold)" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="19.3" stroke="currentColor" strokeOpacity="0.28" strokeWidth="0.7" strokeDasharray="1 2.6" />
      {/* rays */}
      <g stroke="url(#ktb-gold)" strokeWidth="1.2" strokeLinecap="round">
        <path d="M24 3.6v3.2" />
        <path d="M18.6 5.4l1.1 3" />
        <path d="M29.4 5.4l-1.1 3" />
      </g>
      {/* open book */}
      <path
        d="M24 16.2c-3.2-2-7.4-2.4-11-1.5v17.6c3.6-.9 7.8-.5 11 1.5 3.2-2 7.4-2.4 11-1.5V14.7c-3.6-.9-7.8-.5-11 1.5Z"
        fill="url(#ktb-wine)"
        stroke="url(#ktb-gold)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M24 16.4v17.2" stroke="url(#ktb-gold)" strokeWidth="1" strokeLinecap="round" />
      <path d="M16 19.6c1.9-.2 4 .1 5.6.9M16 23.2c1.9-.2 4 .1 5.6.9M16 26.8c1.9-.2 4 .1 5.6.9" stroke="#F3DDA6" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M32 19.6c-1.9-.2-4 .1-5.6.9M32 23.2c-1.9-.2-4 .1-5.6.9M32 26.8c-1.9-.2-4 .1-5.6.9" stroke="#F3DDA6" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
      {/* small star */}
      <path d="M24 8.2l1.3 2.6 2.7.4-2 1.9.5 2.8-2.5-1.4-2.5 1.4.5-2.8-2-1.9 2.7-.4L24 8.2Z" fill="url(#ktb-gold)" />
    </svg>
  );
}

export function Flourish({ className = '', width = 150 }: { className?: string; width?: number }) {
  return (
    <svg width={width} height={14} viewBox="0 0 150 14" fill="none" aria-hidden="true" className={className}>
      <path d="M2 7h48" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
      <path d="M100 7h48" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
      <path d="M56 7c4-5 9-5 13 0-4 5-9 5-13 0Z" stroke="currentColor" strokeWidth="1" />
      <path d="M94 7c-4-5-9-5-13 0 4 5 9 5 13 0Z" stroke="currentColor" strokeWidth="1" />
      <path d="M75 2.2 79.8 7 75 11.8 70.2 7 75 2.2Z" fill="currentColor" fillOpacity="0.85" />
      <circle cx="51" cy="7" r="1.3" fill="currentColor" />
      <circle cx="99" cy="7" r="1.3" fill="currentColor" />
      <circle cx="63.5" cy="7" r="1" fill="currentColor" fillOpacity="0.6" />
      <circle cx="86.5" cy="7" r="1" fill="currentColor" fillOpacity="0.6" />
    </svg>
  );
}

export function CornerFlourish({ className = '' }: { className?: string }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true" className={className}>
      <path d="M2 24V8C2 4.7 4.7 2 8 2h16" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M6 24V10c0-2.2 1.8-4 4-4h14" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.55" />
      <circle cx="6" cy="6" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function eraStyle(eraId: string): CSSProperties {
  return { '--era-color': `var(--era-${eraId})` } as CSSProperties;
}
