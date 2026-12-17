import { useSyncExternalStore } from 'react';
import { CARS, type CarId, getCarById, getPaintForCar } from '@/data/cars';

export type ShowroomPhase = 'outside' | 'opening' | 'hall' | 'studio';
export type StudioView = 'three-quarter' | 'front' | 'side' | 'rear' | 'top';
export type WallMode = 'match' | 'white' | 'stripes';
export type SectionId = 'showroom' | 'race' | 'tunnel' | 'stunts' | 'films' | 'allseven' | 'book' | 'end';

export interface AppState {
  paints: Record<CarId, string>;
  phase: ShowroomPhase;
  activeHallCarIndex: number;
  studioCarId: CarId;
  studioView: StudioView;
  wallMode: WallMode;
  headlightsOn: boolean;
  muted: boolean;
  activeSection: SectionId;
  sectionProgress: number;
  headerDark: boolean;
  loadProgress: number;
  preloaderDone: boolean;
  reducedMotion: boolean;
  webglSupported: boolean;
  bookingCarId: CarId;
  footerCarId: CarId;
}

const initialPaints = Object.fromEntries(
  CARS.map((c) => [c.id, c.defaultPaintId])
) as Record<CarId, string>;

let state: AppState = {
  paints: initialPaints,
  phase: 'outside',
  activeHallCarIndex: 1, // Porsche 911 first highlight or SF90
  studioCarId: '911',
  studioView: 'three-quarter',
  wallMode: 'match',
  headlightsOn: true,
  muted: true,
  activeSection: 'showroom',
  sectionProgress: 0,
  headerDark: true,
  loadProgress: 0,
  preloaderDone: false,
  reducedMotion: false,
  webglSupported: true,
  bookingCarId: 'gt2',
  footerCarId: 'gt2',
};

const listeners = new Set<() => void>();

export function getState(): AppState {
  return state;
}

export function setState(patch: Partial<AppState> | ((prev: AppState) => AppState)): void {
  state = typeof patch === 'function' ? patch(state) : { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function setCarPaint(carId: CarId, paintId: string): void {
  setState((prev) => ({
    ...prev,
    paints: { ...prev.paints, [carId]: paintId },
  }));
}

export function getSelectedPaint(carId: CarId) {
  const car = getCarById(carId);
  return getPaintForCar(car, state.paints[carId]);
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}
