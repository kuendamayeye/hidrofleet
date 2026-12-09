import clsx from 'clsx';

export type LogoVariant = 'mark' | 'full';
export type LogoTone = 'color' | 'light';

interface LogoProps {
  variant?: LogoVariant;
  tone?: LogoTone;
  size?: number;
  className?: string;
  wordmarkClassName?: string;
}

/**
 * HYDROFLEET brand mark.
 * A water-droplet (hydrogen source) framed by two interlocking orbit arcs
 * (energy cycle / corridor flow) — clean, geometric, and readable at small sizes.
 */
export function BrandLogo({
  variant = 'full',
  tone = 'color',
  size = 40,
  className,
  wordmarkClassName,
}: LogoProps) {
  const isLight = tone === 'light';
  const id = isLight ? 'l' : 'd';
  const gradA = `hf-${id}-a`;
  const gradB = `hf-${id}-b`;
  const ink = isLight ? '#FFFFFF' : '#0D2238';
  const accent = isLight ? '#7FE8D6' : '#11A39A';
  const ringTrack = isLight ? 'rgba(255,255,255,0.22)' : 'rgba(15,163,163,0.14)';

  return (
    <span className={clsx('inline-flex items-center gap-3', className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-label="HYDROFLEET"
        role="img"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradA} x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isLight ? '#7FEFE0' : '#18C7BE'} />
            <stop offset="100%" stopColor={isLight ? '#34C9A3' : '#16A06F'} />
          </linearGradient>
          <linearGradient id={gradB} x1="30" y1="10" x2="14" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#0E7FA5'} />
            <stop offset="100%" stopColor={isLight ? '#9FEFE2' : '#11A39A'} />
          </linearGradient>
        </defs>

        {/* orbit track */}
        <ellipse cx="24" cy="24" rx="18.5" ry="18.5" stroke={ringTrack} strokeWidth="3.5" />

        {/* primary orbit arc (teal->green) */}
        <path
          d="M39.5 14.5A18.5 18.5 0 1 0 42 28"
          stroke={`url(#${gradA})`}
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        {/* secondary orbit arc (navy/teal) */}
        <path
          d="M8.8 33.8A18.5 18.5 0 0 0 35.2 39.2"
          stroke={`url(#${gradB})`}
          strokeWidth="3.8"
          strokeLinecap="round"
        />

        {/* motion dots on orbit (fleet/flow) */}
        <circle cx="39.5" cy="14.5" r="2.1" fill={isLight ? '#A7F3E6' : '#18C7BE'} />
        <circle cx="35.2" cy="39.2" r="1.7" fill={isLight ? '#FFFFFF' : '#0E7FA5'} opacity="0.9" />

        {/* hydrogen droplet */}
        <path
          d="M24 12.5C24 12.5 16.2 22.2 16.2 27.6C16.2 32.05 19.7 35.5 24 35.5C28.3 35.5 31.8 32.05 31.8 27.6C31.8 22.2 24 12.5 24 12.5Z"
          fill={`url(#${gradA})`}
        />
        {/* droplet inner highlight */}
        <path
          d="M21.2 27.8C21.2 24.8 24 19.8 24 19.8C24 19.8 20 24.2 20 28.1C20 30.9 21.8 33 24 33.6C22.3 32.8 21.2 30.6 21.2 27.8Z"
          fill={isLight ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.35)'}
        />
        {/* H2 mark inside droplet */}
        <path
          d="M22.1 24.2V30.2M26.0 24.2V30.2M22.1 27.2H26.0"
          stroke={isLight ? '#0B5B70' : '#FFFFFF'}
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <text
          x="27.2"
          y="31.2"
          fontSize="3.4"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, Arial, sans-serif"
          fill={isLight ? '#0B5B70' : '#FFFFFF'}
        >
          2
        </text>
      </svg>

      {variant === 'full' ? (
        <span className={clsx('leading-none', wordmarkClassName)}>
          <span
            className="block font-display text-[1.05em] font-extrabold tracking-[0.14em]"
            style={{ color: ink }}
          >
            HYDRO
            <span style={{ color: accent }}>FLEET</span>
          </span>
          <span
            className={clsx(
              'mt-1 block text-[0.34em] font-semibold uppercase tracking-[0.28em]',
              isLight ? 'text-white/65' : 'text-app-muted',
            )}
          >
            Hydrogen fleet intelligence
          </span>
        </span>
      ) : null}
    </span>
  );
}
