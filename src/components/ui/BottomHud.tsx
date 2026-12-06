import { isSpotId, isZoneMesh, SPOTS, ZONE_MESH_MAP, ZONES } from '../../data/spots';
import { useTourStore } from '../../store/useTourStore';

export interface BottomHudProps {
  className?: string;
}

/**
 * Bilah status teknis monospace di pojok kiri bawah viewport.
 */
export function BottomHud({ className = '' }: BottomHudProps) {
  const mode = useTourStore((state) => state.mode);
  const activeZone = useTourStore((state) => state.activeZone);
  const selectedSpotId = useTourStore((state) => state.selectedSpotId);
  const hoveredMesh = useTourStore((state) => state.hoveredMesh);

  let statusLabel = 'KOMPLEKS ISTANO BASA PAGARUYUNG';

  if (hoveredMesh) {
    if (isSpotId(hoveredMesh)) {
      statusLabel = SPOTS[hoveredMesh].hudCode;
    } else if (isZoneMesh(hoveredMesh)) {
      statusLabel = ZONES[ZONE_MESH_MAP[hoveredMesh]].hudCode;
    }
  } else if (selectedSpotId) {
    statusLabel = SPOTS[selectedSpotId].hudCode;
  } else if (activeZone) {
    statusLabel = ZONES[activeZone].hudCode;
  }

  return (
    <footer
      data-mode={mode}
      aria-live="polite"
      className={`pointer-events-none fixed bottom-5 left-6 z-20 flex max-w-[calc(100vw-3rem)] items-center gap-2.5 font-mono text-[11px] tracking-[0.14em] text-text-muted uppercase sm:text-xs ${className}`}
    >
      {/* Aksen penggaris skala arsitektural */}
      <svg
        viewBox="0 0 28 12"
        className="hidden h-3 w-7 shrink-0 sm:block"
        fill="none"
        aria-hidden="true"
      >
        <path d="M0.5 11.5H27.5" stroke="#949BA8" strokeOpacity="0.45" strokeWidth="1" />
        <path d="M1 7V11.5M7 9V11.5M14 4V11.5M21 9V11.5M27 7V11.5" stroke="#949BA8" strokeOpacity="0.65" strokeWidth="1" />
        <path d="M14 2V6" stroke="#D4AF37" strokeWidth="1.2" />
      </svg>

      {/* Ikon kamera viewfinder minimalis */}
      <svg
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5 shrink-0 text-text-muted"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M1.75 5V2.75H4.5M11.5 2.75H14.25V5M1.75 11V13.25H4.5M11.5 13.25H14.25V11"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="square"
        />
        <circle cx="8" cy="8" r="2" stroke="#D4AF37" strokeWidth="1.2" />
      </svg>

      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden="true" className="shrink-0 text-gonjong-gold">
          —
        </span>
        <span className={`truncate ${hoveredMesh ? 'text-text-primary' : ''}`}>
          {statusLabel}
        </span>
      </div>
    </footer>
  );
}
