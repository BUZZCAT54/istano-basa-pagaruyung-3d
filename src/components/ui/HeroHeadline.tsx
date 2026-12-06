import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTourStore } from '../../store/useTourStore';
import type { ZoneId, ZoneMeshNodeName } from '../../types/tour';

export interface HeroHeadlineProps {
  className?: string;
}

interface AerialZoneAction {
  index: string;
  label: string;
  zoneId: ZoneId;
  meshName: ZoneMeshNodeName;
}

const AERIAL_ZONE_ACTIONS: readonly AerialZoneAction[] = [
  {
    index: '01',
    label: '01 · ISTANO UTAMA',
    zoneId: 'ISTANO_UTAMA',
    meshName: 'HIT_ZONE_ISTANO',
  },
  {
    index: '02',
    label: '02 · LAMAN RANGKIANG',
    zoneId: 'LAMAN_RANGKIANG',
    meshName: 'HIT_ZONE_RANGKIANG',
  },
];

/**
 * Blok tajuk editorial kiri layar (aktif pada mode AERIAL, ZONE_ISTANO, ZONE_RANGKIANG).
 */
export function HeroHeadline({ className = '' }: HeroHeadlineProps) {
  const mode = useTourStore((state) => state.mode);
  const isTransitioning = useTourStore((state) => state.isTransitioning);
  const selectZone = useTourStore((state) => state.selectZone);
  const setHoveredMesh = useTourStore((state) => state.setHoveredMesh);
  const shouldReduceMotion = useReducedMotion();

  const isVisible =
    mode === 'AERIAL' || mode === 'ZONE_ISTANO' || mode === 'ZONE_RANGKIANG';

  const headline =
    mode === 'ZONE_ISTANO'
      ? 'PILIH LANTAI'
      : mode === 'ZONE_RANGKIANG'
        ? 'PILIH RANGKIANG'
        : 'PILIH SUDUT PANDANG';

  const subtitle =
    mode === 'ZONE_ISTANO'
      ? 'ISTANO UTAMA · 3 TINGKAT'
      : mode === 'ZONE_RANGKIANG'
        ? 'LAMAN ADAT & LUMBUNG'
        : 'ISTANO UTAMA & LAMAN RANGKIANG';

  const positionClass =
    mode === 'AERIAL'
      ? 'top-[54%] -translate-y-1/2'
      : 'top-24 sm:top-[30%] sm:-translate-y-1/2';

  return (
    <AnimatePresence mode="wait">
      {isVisible && (
        <motion.section
          key={mode}
          aria-live="polite"
          initial={
            shouldReduceMotion
              ? { opacity: 0 }
              : { opacity: 0, x: -16 }
          }
          animate={
            shouldReduceMotion
              ? { opacity: 1 }
              : { opacity: 1, x: 0 }
          }
          exit={
            shouldReduceMotion
              ? { opacity: 0 }
              : { opacity: 0, x: -12 }
          }
          transition={{
            duration: shouldReduceMotion ? 0.01 : 0.32,
            ease: [0.22, 1, 0.36, 1],
          }}
          className={`pointer-events-none fixed left-[4%] z-20 max-w-[min(calc(100vw-2rem),420px)] ${positionClass} ${className}`}
        >
          <h1 className="font-display text-4xl leading-[0.92] font-bold tracking-[-0.01em] text-text-primary uppercase drop-shadow-[0_2px_18px_rgba(7,9,13,0.9)] sm:text-5xl lg:text-6xl">
            {headline}
          </h1>
          <p className="mt-2.5 font-sans text-xs font-semibold tracking-[0.06em] text-text-muted uppercase sm:text-[13px]">
            {subtitle}
          </p>

          {mode === 'AERIAL' && (
            <div
              role="group"
              aria-label="Pemilihan zona eksplorasi"
              className="pointer-events-auto mt-5 flex flex-wrap gap-2.5"
            >
              {AERIAL_ZONE_ACTIONS.map((item) => (
                <button
                  key={item.zoneId}
                  type="button"
                  disabled={isTransitioning}
                  onClick={() => selectZone(item.zoneId)}
                  onMouseEnter={() => setHoveredMesh(item.meshName)}
                  onMouseLeave={() => setHoveredMesh(null)}
                  onFocus={() => setHoveredMesh(item.meshName)}
                  onBlur={() => setHoveredMesh(null)}
                  className="inline-flex min-h-[44px] items-center rounded-md px-4 py-2 font-mono text-[11px] font-medium tracking-[0.1em] text-text-primary uppercase hud-glass transition-colors hover:border-gonjong-gold hover:text-gonjong-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40 sm:text-xs"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
