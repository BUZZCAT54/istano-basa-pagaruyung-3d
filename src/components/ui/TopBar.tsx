import { useId } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { useTourStore } from '../../store/useTourStore';

export interface TopBarProps {
  onToggleMenu?: () => void;
  className?: string;
}

/**
 * Lencana emblem geometris Marawa Minangkabau & siluet atap gonjong.
 */
function MarawaEmblem() {
  const clipId = useId();

  return (
    <svg
      viewBox="0 0 40 40"
      className="h-8 w-8 shrink-0 sm:h-9 sm:w-9"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M20 3.5L34.5 9.5V20.5C34.5 28.2 28.2 33.8 20 37C11.8 33.8 5.5 28.2 5.5 20.5V9.5L20 3.5Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="4" y="3" width="32" height="35" fill="#07090D" />
        <path d="M5.5 21.5L20 27.5L34.5 21.5V37.5H5.5V21.5Z" fill="#B81D24" />
        <path d="M11 29.5L20 37L29 29.5L20 32.5L11 29.5Z" fill="#07090D" />
        <path
          d="M5.5 21.5L20 27.5L34.5 21.5"
          stroke="#D4AF37"
          strokeWidth="1.1"
        />
      </g>

      <path
        d="M20 3.5L34.5 9.5V20.5C34.5 28.2 28.2 33.8 20 37C11.8 33.8 5.5 28.2 5.5 20.5V9.5L20 3.5Z"
        stroke="#D4AF37"
        strokeWidth="1.25"
      />

      {/* Siluet tiga puncak gonjong di bagian atas perisai */}
      <path
        d="M9.5 19.2C11.8 18.8 12.6 14.5 13.1 10.6C14.6 14.4 16.5 16.6 18.1 16.6L20 9.4L21.9 16.6C23.5 16.6 25.4 14.4 26.9 10.6C27.4 14.5 28.2 18.8 30.5 19.2"
        stroke="#D4AF37"
        strokeWidth="1.35"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path d="M10.5 21.2H29.5" stroke="#F4F3EE" strokeWidth="0.9" strokeOpacity="0.8" />
    </svg>
  );
}

/**
 * Bilah navigasi atas tipis bergaya editorial dark HUD.
 */
export function TopBar({ onToggleMenu, className = '' }: TopBarProps) {
  const mode = useTourStore((state) => state.mode);
  const isTransitioning = useTourStore((state) => state.isTransitioning);
  const goToAerial = useTourStore((state) => state.goToAerial);
  const resetSelection = useTourStore((state) => state.resetSelection);
  const shouldReduceMotion = useReducedMotion();

  const cameraStatus = isTransitioning
    ? 'TRANSISI'
    : mode === 'POV' || mode === 'CARD_PREVIEW' || mode === 'PASS_CONFIRMED'
      ? 'POV'
      : 'ORBIT';

  const isOrbit = cameraStatus === 'ORBIT';

  return (
    <header
      className={`pointer-events-auto fixed top-3 right-3 left-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border-b border-white/10 px-2.5 py-1.5 sm:top-4 sm:right-4 sm:left-4 sm:flex-nowrap sm:gap-4 sm:px-4 sm:py-2 hud-glass ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <MarawaEmblem />
        <div className="flex min-w-0 flex-col leading-none">
          <span className="font-mono text-[8.5px] tracking-[0.16em] text-text-muted uppercase sm:text-[10px] sm:tracking-[0.18em]">
            ISTANO BASA
          </span>
          <span className="truncate font-display text-[13px] font-bold tracking-[0.04em] text-text-primary uppercase sm:text-base">
            PAGARUYUNG
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
        {mode === 'POV' && (
          <button
            type="button"
            onClick={resetSelection}
            disabled={isTransitioning}
            aria-label="Kembali ke pemilihan zona"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-white/15 bg-white/[0.03] text-text-primary transition-colors hover:border-gonjong-gold hover:text-gonjong-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40 sm:h-9 sm:w-9"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {mode !== 'AERIAL' && (
          <button
            type="button"
            onClick={goToAerial}
            disabled={isTransitioning}
            className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 bg-white/[0.03] px-2 py-1.5 font-mono text-[9.5px] tracking-[0.06em] text-text-primary uppercase whitespace-nowrap transition-colors hover:border-gonjong-gold hover:text-gonjong-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40 sm:min-h-[36px] sm:px-3.5 sm:text-[11px] sm:tracking-[0.1em]"
          >
            KEMBALI KE UDARA
          </button>
        )}

        {onToggleMenu && (
          <button
            type="button"
            onClick={onToggleMenu}
            disabled={isTransitioning}
            aria-label="Buka menu navigasi"
            className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[10px] tracking-[0.1em] text-text-muted uppercase transition-colors hover:border-gonjong-gold hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40 sm:min-h-[36px] sm:px-3 sm:text-[11px] sm:tracking-[0.12em]"
          >
            MENU
          </button>
        )}

        <div
          aria-live="polite"
          aria-label={`Status kamera: ${cameraStatus}`}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-2 py-1 sm:gap-1.5 sm:px-3 sm:py-1.5"
        >
          <svg
            viewBox="0 0 20 20"
            className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
              isTransitioning && !shouldReduceMotion ? 'animate-spin' : ''
            }`}
            style={
              isTransitioning && !shouldReduceMotion
                ? { animationDuration: '3s' }
                : undefined
            }
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="10"
              cy="10"
              r="7.25"
              stroke={isOrbit ? '#949BA8' : '#D4AF37'}
              strokeWidth="1"
              strokeOpacity="0.45"
              strokeDasharray={isTransitioning ? '4 3' : undefined}
            />
            <path
              d="M10 2.75A7.25 7.25 0 0 1 17.25 10"
              stroke="#D4AF37"
              strokeWidth="1.4"
              strokeLinecap="square"
            />
            <circle
              cx="10"
              cy="10"
              r="1.75"
              fill={cameraStatus === 'POV' ? '#D4AF37' : '#F4F3EE'}
            />
          </svg>
          <span
            className={`font-mono text-[9.5px] font-medium tracking-[0.12em] uppercase sm:text-[10px] sm:tracking-[0.14em] ${
              isOrbit ? 'text-text-muted' : 'text-gonjong-gold'
            }`}
          >
            {cameraStatus}
          </span>
        </div>
      </div>
    </header>
  );
}
