import { useMemo } from 'react';
import { Experience } from './components/canvas/Experience';
import { BottomHud } from './components/ui/BottomHud';
import { HeroHeadline } from './components/ui/HeroHeadline';
import { PassModal } from './components/ui/PassModal';
import { SpotSelectorHUD } from './components/ui/SpotSelectorHUD';
import { TopBar } from './components/ui/TopBar';
import { useTourStore } from './store/useTourStore';

function Phase1StateDebugPanel() {
  const mode = useTourStore((state) => state.mode);
  const activeZone = useTourStore((state) => state.activeZone);
  const selectedSpotId = useTourStore((state) => state.selectedSpotId);
  const hoveredMesh = useTourStore((state) => state.hoveredMesh);
  const bookingCode = useTourStore((state) => state.bookingCode);
  const isTransitioning = useTourStore((state) => state.isTransitioning);

  const goToAerial = useTourStore((state) => state.goToAerial);
  const selectZone = useTourStore((state) => state.selectZone);
  const selectSpot = useTourStore((state) => state.selectSpot);
  const openCardPreview = useTourStore((state) => state.openCardPreview);
  const confirmPass = useTourStore((state) => state.confirmPass);
  const resetSelection = useTourStore((state) => state.resetSelection);
  const setHoveredMesh = useTourStore((state) => state.setHoveredMesh);

  return (
    <aside
      aria-label="Panel verifikasi state"
      className="pointer-events-auto fixed right-4 bottom-4 z-50 w-64 rounded-lg p-3 font-mono text-[10px] text-text-primary hud-glass"
    >
      <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5 text-[10px] tracking-[0.12em] text-gonjong-gold uppercase">
        <span>STATE DEBUG</span>
        <span>{isTransitioning ? 'LOCKED' : 'READY'}</span>
      </div>

      <dl className="space-y-0.5 text-[10px] text-text-muted">
        <div className="flex justify-between gap-2">
          <dt>mode:</dt>
          <dd className="text-text-primary">{mode}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>zone:</dt>
          <dd className="text-text-primary">{activeZone ?? 'null'}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>spot:</dt>
          <dd className="truncate text-text-primary">{selectedSpotId ?? 'null'}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>hover:</dt>
          <dd className="truncate text-text-primary">{hoveredMesh ?? 'null'}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>pass:</dt>
          <dd className="text-gonjong-gold">{bookingCode}</dd>
        </div>
      </dl>

      <div className="mt-2.5 grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={goToAerial}
          className="rounded border border-white/15 px-1.5 py-1 text-left hover:border-gonjong-gold"
        >
          AERIAL
        </button>
        <button
          type="button"
          onClick={() => selectZone('ISTANO_UTAMA')}
          className="rounded border border-white/15 px-1.5 py-1 text-left hover:border-gonjong-gold"
        >
          ZONE_ISTANO
        </button>
        <button
          type="button"
          onClick={() => selectZone('LAMAN_RANGKIANG')}
          className="rounded border border-white/15 px-1.5 py-1 text-left hover:border-gonjong-gold"
        >
          ZONE_RANGKIANG
        </button>
        <button
          type="button"
          onClick={() => selectSpot('SPOT_LANTAI_2')}
          className="rounded border border-white/15 px-1.5 py-1 text-left hover:border-gonjong-gold"
        >
          POV LANTAI 2
        </button>
        <button
          type="button"
          onClick={openCardPreview}
          disabled={!selectedSpotId}
          className="rounded border border-white/15 px-1.5 py-1 text-left hover:border-gonjong-gold disabled:opacity-40"
        >
          CARD_PREVIEW
        </button>
        <button
          type="button"
          onClick={confirmPass}
          disabled={!selectedSpotId}
          className="rounded border border-white/15 px-1.5 py-1 text-left hover:border-gonjong-gold disabled:opacity-40"
        >
          CONFIRM_PASS
        </button>
        <button
          type="button"
          onClick={() =>
            setHoveredMesh(hoveredMesh ? null : 'SPOT_RANGKIANG_SITINJAU')
          }
          className="rounded border border-white/15 px-1.5 py-1 text-left hover:border-gonjong-gold"
        >
          TOGGLE_HOVER
        </button>
        <button
          type="button"
          onClick={resetSelection}
          className="rounded border border-white/15 px-1.5 py-1 text-left hover:border-gonjong-gold"
        >
          RESET_SPOT
        </button>
      </div>
    </aside>
  );
}

export function App() {
  const showDebugPanel = useMemo(() => {
    if (typeof window === 'undefined') {
      return false;
    }
    return new URLSearchParams(window.location.search).get('debug') === '1';
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-canvas text-text-primary">
      <Experience />

      <div className="pointer-events-none relative z-10 h-full w-full">
        <TopBar />
        <HeroHeadline />
        <SpotSelectorHUD />
        <BottomHud />
        <PassModal />
      </div>

      {showDebugPanel && <Phase1StateDebugPanel />}
    </main>
  );
}

export default App;
