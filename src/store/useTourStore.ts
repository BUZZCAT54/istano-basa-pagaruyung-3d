import { create } from 'zustand';
import { SPOTS } from '../data/spots';
import type {
  MeshNodeName,
  SpotId,
  TourMode,
  ZoneId,
} from '../types/tour';

export function generateBookingCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `PGR-2026-${digits}`;
}

export interface TourState {
  mode: TourMode;
  activeZone: ZoneId | null;
  selectedSpotId: SpotId | null;
  hoveredMesh: MeshNodeName | null;
  bookingCode: string;
  isTransitioning: boolean;
}

export interface TourActions {
  goToAerial: () => void;
  selectZone: (zone: ZoneId) => void;
  selectSpot: (spotId: SpotId) => void;
  setHoveredMesh: (mesh: MeshNodeName | null) => void;
  openCardPreview: () => void;
  confirmPass: () => void;
  resetSelection: () => void;
  setTransitioning: (flag: boolean) => void;
}

export type TourStore = TourState & TourActions;

export const useTourStore = create<TourStore>((set) => ({
  mode: 'AERIAL',
  activeZone: null,
  selectedSpotId: null,
  hoveredMesh: null,
  bookingCode: generateBookingCode(),
  isTransitioning: false,

  goToAerial: () =>
    set((state) => {
      if (state.isTransitioning) {
        return state;
      }
      return {
        mode: 'AERIAL',
        activeZone: null,
        selectedSpotId: null,
        hoveredMesh: null,
      };
    }),

  selectZone: (zone) =>
    set((state) => {
      if (state.isTransitioning) {
        return state;
      }
      return {
        mode: zone === 'ISTANO_UTAMA' ? 'ZONE_ISTANO' : 'ZONE_RANGKIANG',
        activeZone: zone,
        selectedSpotId: null,
        hoveredMesh: null,
      };
    }),

  selectSpot: (spotId) =>
    set((state) => {
      if (state.isTransitioning) {
        return state;
      }
      const spot = SPOTS[spotId];
      return {
        mode: 'POV',
        activeZone: spot.zone,
        selectedSpotId: spotId,
        hoveredMesh: null,
      };
    }),

  setHoveredMesh: (mesh) =>
    set((state) => {
      if (state.hoveredMesh === mesh) {
        return state;
      }
      return { hoveredMesh: mesh };
    }),

  openCardPreview: () =>
    set((state) => {
      if (state.isTransitioning || !state.selectedSpotId) {
        return state;
      }
      return { mode: 'CARD_PREVIEW' };
    }),

  confirmPass: () =>
    set((state) => {
      if (state.isTransitioning || !state.selectedSpotId) {
        return state;
      }
      return { mode: 'PASS_CONFIRMED' };
    }),

  resetSelection: () =>
    set((state) => {
      if (state.isTransitioning) {
        return state;
      }
      const nextMode: TourMode =
        state.activeZone === 'ISTANO_UTAMA'
          ? 'ZONE_ISTANO'
          : state.activeZone === 'LAMAN_RANGKIANG'
            ? 'ZONE_RANGKIANG'
            : 'AERIAL';

      return {
        mode: nextMode,
        selectedSpotId: null,
        hoveredMesh: null,
        bookingCode: generateBookingCode(),
      };
    }),

  setTransitioning: (flag) => set({ isTransitioning: flag }),
}));
