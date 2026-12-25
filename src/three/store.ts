"use client";

import { useSyncExternalStore } from "react";
import type { Board } from "./board";

/** The PMO Tracker board as the page has it now. The scene draws the cards and moves their HTML labels with them. */
export type BoardScene = {
  board: HTMLElement;
  signal: HTMLElement;
  cards: HTMLElement[];
  heads: HTMLElement[];
  state: Board;
  /** Cards still scattered around, waiting to be sorted. */
  loose: boolean[];
  /** Card being dragged and where its centre is, in board px. */
  drag: { card: number; x: number; y: number; over: number } | null;
  /** Where the scene has each card right now, in board px (written every frame, so a drag starts from there). */
  now: { x: number; y: number }[];
  /** Card under the mouse. */
  hover: number | null;
};

/**
 * Tiny shared store between the HTML page and the 3D scene.
 * The scene reads it every frame with `scene.get()` (no React re-renders);
 * HTML components subscribe with `useScene(selector)`.
 */
export type SceneState = {
  /** Pointer in screen px, and whether it is over an interactive 3D area. */
  pointer: { x: number; y: number; over: boolean };
  /** Ribbon under the pointer, or null. */
  hover: number | null;
  /** Ribbon picked by tap, click or keyboard, or null. */
  selected: number | null;
  /** Core spin velocity from dragging, rad per frame. */
  spinVelocity: number;
  /** True once the live scene has drawn; until then the page shows the matching still. */
  live: boolean;
  /** Frame rate the browser itself allows, measured before the 3D starts (battery savers cap it at 30). */
  refresh: number;
  /** True when the 3D failed or is unavailable; the page shows the still image. */
  failed: boolean;
  /** DOM anchors the scene composes against. */
  stageEl: HTMLElement | null;
  textEl: HTMLElement | null;
  /** "How I ship": where the core goes, the heading it passes on small screens, and what the panel is doing. */
  shipEl: HTMLElement | null;
  shipTextEl: HTMLElement | null;
  shipStage: number;
  shipPaused: boolean;
  /** "Impact in numbers": the core's place on desktop, the four object cells and the text the core passes. */
  impact: { home: HTMLElement; cells: HTMLElement[]; texts: HTMLElement[] } | null;
  pmo: BoardScene | null;
};

let state: SceneState = {
  pointer: { x: 0, y: 0, over: false },
  hover: null,
  selected: null,
  spinVelocity: 0,
  live: false,
  refresh: 60,
  failed: false,
  stageEl: null,
  textEl: null,
  shipEl: null,
  shipTextEl: null,
  shipStage: 0,
  shipPaused: false,
  impact: null,
  pmo: null,
};

const listeners = new Set<() => void>();

export const scene = {
  get: () => state,
  set(patch: Partial<SceneState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  /** Mutate without notifying (for per-frame values the HTML doesn't show). */
  mutate(fn: (s: SceneState) => void) {
    fn(state);
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useScene<T>(select: (s: SceneState) => T): T {
  return useSyncExternalStore(
    scene.subscribe,
    () => select(state),
    () => select(state),
  );
}

/** The ribbon currently emphasised (hover wins over a selection). */
export const focusedRibbon = (s: SceneState) => s.hover ?? s.selected;
