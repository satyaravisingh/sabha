import type { SVGProps } from 'react';

interface AntlokaLogoProps extends SVGProps<SVGSVGElement> {
  size?: number;
  variant?: 'seal' | 'mark';
}

/**
 * Antloka Brand Mark — "The Budding Queen & Human Sun-Crown"
 *
 * Visual story:
 * - Outstretched golden Queen wings sweeping upward symbolize decentralization ("budding")
 *   breaking out from centralized AI towers.
 * - The sovereign emerald Ant Queen lifts toward an open 3-point human crown & rising sun,
 *   symbolizing power returning to human civilization.
 */
export function AntlokaLogo({
  size = 34,
  variant = 'seal',
  className,
  ...rest
}: AntlokaLogoProps) {
  if (variant === 'mark') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
        {...rest}
      >
        {/* Rising Sovereign Sun */}
        <circle cx="32" cy="14" r="5" fill="#D97706" />
        <path
          d="M32 4.5V7.2M24.2 7.5L26 9.5M39.8 7.5L38 9.5M20.5 13.5H23.5M40.5 13.5H43.5"
          stroke="#D97706"
          strokeWidth="1.9"
          strokeLinecap="round"
        />

        {/* Open Sovereign Human Crown */}
        <path
          d="M21 20.5L25.2 26.2H38.8L43 20.5L37.4 23.2L32 18.2L26.6 23.2L21 20.5Z"
          fill="#D97706"
        />

        {/* Outstretched Decentralized Queen Wings (left & right) */}
        <path
          d="M27.5 34.5C18.5 31 11 23 11.5 14C15.8 18.2 21.8 25.5 28 31.2"
          stroke="#D97706"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M27.2 37C19 36.2 13 33.2 10.5 28C15.5 29.8 21.2 32.5 27.2 34.8"
          stroke="#D97706"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M36.5 34.5C45.5 31 53 23 52.5 14C48.2 18.2 42.2 25.5 36 31.2"
          stroke="#D97706"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M36.8 37C45 36.2 51 33.2 53.5 28C48.5 29.8 42.8 32.5 36.8 34.8"
          stroke="#D97706"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Sovereign Emerald Ant Queen Silhouette */}
        <path
          d="M29.5 30.8C28.2 28.4 27 27.6 25.5 27M34.5 30.8C35.8 28.4 37 27.6 38.5 27"
          stroke="#0F766E"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="32" cy="32.8" r="3.4" fill="#0F766E" />
        <ellipse cx="32" cy="39.8" rx="3.2" ry="4.4" fill="#0F766E" />
        <path
          d="M32 45.2C35.8 45.2 38.2 48.8 37.2 53.2C36.4 56.8 34.2 59.2 32 60.4C29.8 59.2 27.6 56.8 26.8 53.2C25.8 48.8 28.2 45.2 32 45.2Z"
          fill="#0F766E"
        />
        {/* Crisp gaster bands */}
        <path
          d="M27.7 51.2H36.3M28.6 55.2H35.4"
          stroke="#F7F3EC"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      <defs>
        <linearGradient id="antloka-bg" x1="8" y1="6" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#134E4A" />
          <stop offset="100%" stopColor="#092220" />
        </linearGradient>
        <linearGradient id="antloka-gold" x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="52%" stopColor="#F5B942" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Deep Sovereign Emerald Seal */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#antloka-bg)" />
      <rect
        x="4.5"
        y="4.5"
        width="55"
        height="55"
        rx="13.5"
        stroke="url(#antloka-gold)"
        strokeOpacity="0.45"
        strokeWidth="1.25"
      />

      {/* Luminous Sun Halo behind Queen */}
      <circle cx="32" cy="27.5" r="9.5" fill="#FEF3C7" fillOpacity="0.16" />

      {/* Open Human Sovereign Crown */}
      <path
        d="M22.5 14.5L26.2 20.5H37.8L41.5 14.5L36.2 17.4L32 11.4L27.8 17.4L22.5 14.5Z"
        fill="url(#antloka-gold)"
      />
      <rect x="26.2" y="21.6" width="11.6" height="1.8" rx="0.9" fill="#FDE68A" />

      {/* Sweeping Decentralized Queen Wings */}
      <path
        d="M28 33.8C18.8 30.8 11.4 23.6 10.6 15.8C15.5 19.6 22 26 28.4 31.2Z"
        fill="url(#antloka-gold)"
        fillOpacity="0.92"
      />
      <path
        d="M27.6 36.2C19.8 36 13.8 33.5 11.4 28.8C16.2 30.4 21.8 32.6 27.6 34.4Z"
        fill="url(#antloka-gold)"
        fillOpacity="0.72"
      />
      <path
        d="M36 33.8C45.2 30.8 52.6 23.6 53.4 15.8C48.5 19.6 42 26 35.6 31.2Z"
        fill="url(#antloka-gold)"
        fillOpacity="0.92"
      />
      <path
        d="M36.4 36.2C44.2 36 50.2 33.5 52.6 28.8C47.8 30.4 42.2 32.6 36.4 34.4Z"
        fill="url(#antloka-gold)"
        fillOpacity="0.72"
      />

      {/* Antennae reaching toward the Crown */}
      <path
        d="M29.8 29.8C28.4 27.4 27.3 26.2 25.8 25.4M34.2 29.8C35.6 27.4 36.7 26.2 38.2 25.4"
        stroke="#FDE68A"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Winged Queen Body */}
      <circle cx="32" cy="31.8" r="3.1" fill="#FEF3C7" />
      <ellipse cx="32" cy="38.2" rx="3" ry="4" fill="url(#antloka-gold)" />
      <path
        d="M32 43.2C35.5 43.2 37.8 46.4 36.9 50.3C36.1 53.5 34.1 55.6 32 56.7C29.9 55.6 27.9 53.5 27.1 50.3C26.2 46.4 28.5 43.2 32 43.2Z"
        fill="url(#antloka-gold)"
      />
      {/* Crisp Emerald Gaster Bands */}
      <path
        d="M27.8 48.6H36.2M28.6 52.1H35.4"
        stroke="#0D2B27"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
