import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getSpotsByZone, SPOTS, ZONES } from '../../data/spots';
import { useTourStore } from '../../store/useTourStore';
import type { ZoneId, ZoneMeshNodeName } from '../../types/tour';

export interface SpotSelectorHUDProps {
  className?: string;
}

/**
 * Ikon panah geometris tajam untuk tombol aksi utama.
 */
function SharpArrowIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.5 8H12.5M9 4L13 8L9 12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/**
 * Panel pemilihan spot pada mode ZONE_* dan kartu info arsitektur ringkas pada mode POV.
 */
export function SpotSelectorHUD({ className = '' }: SpotSelectorHUDProps) {
  const mode = useTourStore((state) => state.mode);
  const activeZone = useTourStore((state) => state.activeZone);
  const selectedSpotId = useTourStore((state) => state.selectedSpotId);
  const hoveredMesh = useTourStore((state) => state.hoveredMesh);
  const isTransitioning = useTourStore((state) => state.isTransitioning);

  const selectZone = useTourStore((state) => state.selectZone);
  const selectSpot = useTourStore((state) => state.selectSpot);
  const setHoveredMesh = useTourStore((state) => state.setHoveredMesh);
  const openCardPreview = useTourStore((state) => state.openCardPreview);
  const resetSelection = useTourStore((state) => state.resetSelection);
  const goToAerial = useTourStore((state) => state.goToAerial);
  const shouldReduceMotion = useReducedMotion();

  const isZoneMode =
    (mode === 'ZONE_ISTANO' || mode === 'ZONE_RANGKIANG') && activeZone !== null;
  const isPovMode = mode === 'POV' && selectedSpotId !== null;

  const zoneSpots = activeZone ? getSpotsByZone(activeZone) : [];
  const otherZoneId: ZoneId | null =
    activeZone === 'ISTANO_UTAMA'
      ? 'LAMAN_RANGKIANG'
      : activeZone === 'LAMAN_RANGKIANG'
        ? 'ISTANO_UTAMA'
        : null;
  const otherZoneMesh: ZoneMeshNodeName | null =
    otherZoneId === 'ISTANO_UTAMA'
      ? 'HIT_ZONE_ISTANO'
      : otherZoneId === 'LAMAN_RANGKIANG'
        ? 'HIT_ZONE_RANGKIANG'
        : null;

  const activeSpot = selectedSpotId ? SPOTS[selectedSpotId] : null;

  return (
    <AnimatePresence mode="wait">
      {isZoneMode && activeZone && (
        <motion.nav
          key={`zone-${activeZone}`}
          aria-label="Pemilihan titik pandang"
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          transition={{
            duration: shouldReduceMotion ? 0.01 : 0.25,
            ease: [0.22, 1, 0.36, 1],
          }}
          className={`pointer-events-auto fixed bottom-14 left-[4%] z-20 w-[min(calc(100vw-2rem),390px)] rounded-[12px] p-3 hud-glass ${className}`}
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <span className="font-mono text-[10px] tracking-[0.14em] text-text-muted uppercase">
              {ZONES[activeZone].title}
            </span>

            <div className="flex items-center gap-1.5">
              {otherZoneId && otherZoneMesh && (
                <button
                  type="button"
                  disabled={isTransitioning}
                  onClick={() => selectZone(otherZoneId)}
                  onMouseEnter={() => setHoveredMesh(otherZoneMesh)}
                  onMouseLeave={() => setHoveredMesh(null)}
                  onFocus={() => setHoveredMesh(otherZoneMesh)}
                  onBlur={() => setHoveredMesh(null)}
                  className="min-h-[32px] rounded border border-white/15 px-2 py-1 font-mono text-[10px] tracking-[0.08em] text-text-primary uppercase transition-colors hover:border-gonjong-gold hover:text-gonjong-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40"
                >
                  {otherZoneId === 'LAMAN_RANGKIANG'
                    ? 'KE RANGKIANG'
                    : 'KE ISTANO'}
                </button>
              )}
              <button
                type="button"
                disabled={isTransitioning}
                onClick={goToAerial}
                className="min-h-[32px] rounded border border-white/15 px-2 py-1 font-mono text-[10px] tracking-[0.08em] text-text-muted uppercase transition-colors hover:border-gonjong-gold hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40"
              >
                UDARA
              </button>
            </div>
          </div>

          <ul className="flex flex-col gap-1.5">
            {zoneSpots.map((spot, index) => {
              const isHighlighted = hoveredMesh === spot.meshName;
              const stepCode = String(index + 1).padStart(2, '0');

              return (
                <li key={spot.id}>
                  <button
                    type="button"
                    disabled={isTransitioning}
                    onClick={() => selectSpot(spot.id)}
                    onMouseEnter={() => setHoveredMesh(spot.meshName)}
                    onMouseLeave={() => setHoveredMesh(null)}
                    onFocus={() => setHoveredMesh(spot.meshName)}
                    onBlur={() => setHoveredMesh(null)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40 ${
                      isHighlighted
                        ? 'border-gonjong-gold bg-white/[0.06]'
                        : 'border-white/10 bg-white/[0.02] hover:border-gonjong-gold'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="font-mono text-[11px] font-medium tracking-[0.08em] text-gonjong-gold">
                        {stepCode}
                      </span>
                      <span className="truncate font-sans text-xs font-semibold tracking-[0.04em] text-text-primary uppercase">
                        {spot.title}
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`font-mono text-[10px] tracking-[0.12em] uppercase transition-colors ${
                        isHighlighted ? 'text-gonjong-gold' : 'text-text-muted'
                      }`}
                    >
                      POV
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </motion.nav>
      )}

      {isPovMode && activeSpot && (
        <motion.aside
          key={`pov-${activeSpot.id}`}
          aria-label={`Informasi arsitektur ${activeSpot.title}`}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          transition={{
            duration: shouldReduceMotion ? 0.01 : 0.28,
            ease: [0.22, 1, 0.36, 1],
          }}
          className={`pointer-events-auto fixed bottom-14 left-[4%] z-20 w-[min(calc(100vw-2rem),420px)] rounded-[12px] p-4 sm:p-5 hud-glass ${className}`}
        >
          <p className="font-mono text-[10px] tracking-[0.14em] text-gonjong-gold uppercase">
            {ZONES[activeSpot.zone].title}
          </p>
          <h2 className="mt-1 font-display text-xl leading-[1.05] font-bold tracking-[-0.01em] text-text-primary uppercase sm:text-2xl">
            {activeSpot.title}
          </h2>
          <p className="mt-2 font-sans text-xs leading-relaxed text-text-primary/90 sm:text-[13px]">
            {activeSpot.philosophy}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isTransitioning}
              onClick={resetSelection}
              className="inline-flex min-h-[44px] items-center rounded-full border border-white/20 bg-white/[0.04] px-4 py-2 font-mono text-[11px] tracking-[0.12em] text-text-primary uppercase transition-colors hover:border-gonjong-gold hover:text-gonjong-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40 sm:min-h-[38px]"
            >
              KEMBALI KE ZONA
            </button>

            <button
              type="button"
              disabled={isTransitioning}
              onClick={openCardPreview}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-marawa-red px-5 py-2 font-mono text-[11px] font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:bg-marawa-red-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gonjong-gold disabled:opacity-40 sm:min-h-[38px]"
            >
              <span>LIHAT PASS</span>
              <SharpArrowIcon />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
