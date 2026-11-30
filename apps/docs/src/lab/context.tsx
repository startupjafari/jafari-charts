import { createContext, useContext } from 'react';
import type { SceneId } from './catalog';

/** The language-neutral site path of a scene: `/playground/gallery`. */
export function scenePath(id: SceneId): string {
  return `/playground/${id}`;
}

/** A query parameter of the page (`?animation=off`, `?chart=line`…). */
export function readParam(name: string): string | null {
  return new URLSearchParams(location.search).get(name) || null;
}

/**
 * Sets (or, with `null`, removes) query parameters without adding a history entry. The
 * site routes in the hash, so scene settings in the query survive moving between pages.
 */
export function replaceParams(updates: Record<string, string | null>) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(updates)) {
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history.replaceState(history.state, '', url);
}

/** Id of the entry-animations switch: focus is kept on it when the scene's charts remount. */
export const ANIMATION_SWITCH_ID = 'lab-animation-switch';

export interface LabState {
  scene: SceneId;
  /** Entry animations; `?animation=off` turns them off (the e2e suites do). */
  animation: boolean;
  setAnimation: (on: boolean) => void;
}

export const LabContext = createContext<LabState | null>(null);

export function useLab(): LabState {
  const value = useContext(LabContext);
  if (!value) throw new Error('useLab() outside <LabScene>');
  return value;
}

/** Whether scenes should animate charts in. */
export function useAnimation(): boolean {
  return useLab().animation;
}
