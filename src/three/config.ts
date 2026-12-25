/**
 * Single source of truth for the 3D scene: camera, colors, timing and quality.
 * Tweak values here rather than in the scene components.
 */

export type ThemeName = "dark" | "light";

/**
 * Quality only ever changes resolution and, as a last resort, ribbon density.
 * Glass, glow and nodes look the same at every level, nothing recompiles, and
 * it settles for good, so the picture never flickers between levels.
 */
export type Quality = {
  rows: number; // threads across a ribbon
  cols: number; // points along a ribbon
  /** Pixel ratios to try, best first. The last one is the floor. */
  dpr: number[];
};

export function qualityFor(width: number, deviceRatio: number): Quality {
  const levels = (list: number[]) => [...new Set(list.map((r) => Math.min(r, Math.max(1, deviceRatio))))];
  if (width < 640) return { rows: 19, cols: 300, dpr: levels([1.5]) };
  if (width < 1024) return { rows: 25, cols: 400, dpr: levels([2, 1.75, 1.5]) };
  return { rows: 31, cols: 500, dpr: levels([2, 1.75, 1.5]) };
}

/** Below this share of the achievable frame rate (at most 60), the scene steps down one level. */
export const MIN_FPS_SHARE = 0.87;

/** Core size relative to the scene. Desktop is 20% larger. */
export const CORE_RADIUS = { mobile: 1.1, desktop: 1.2 };

export const CAMERA = { fov: 35, z: 10 };

export const TIMING = {
  /** The live scene opens on exactly this moment, the same one the still images show. */
  startAt: 2.2,
  /** Then flow and glow ease up from here to full. */
  easeInSeconds: 3,
  startGlow: 0.84,
  pulseEvery: [6, 8] as [number, number],
  pulseSeconds: 1.1,
  idleSpin: 0.12, // core rotation, rad/s
  flowSpeed: 1.6, // ribbon wave speed
};

/** Ribbon count and team nodes: 4 workstreams, 10 people each (40+ engineers). */
export const WORKSTREAMS = 4;
export const NODES_PER_STREAM = 10;

export const PALETTE: Record<
  ThemeName,
  {
    bg: string;
    ribbonA: string; // back of a ribbon, far end
    ribbonB: string; // face of a ribbon, near the core
    crest: number; // brightness added on wave crests
    nodes: [string, string];
    coreA: string; // outer inner-light
    coreB: string; // body of the inner light (its centre is white)
    glass: string;
    additive: boolean;
    halo: number;
    ring: number;
    shadowOpacity: number;
    fogFar: number;
    alphaMul: number;
    glow: number;
  }
> = {
  dark: {
    bg: "#09090b",
    ribbonA: "#2563eb",
    ribbonB: "#22d3ee",
    crest: 0.7,
    nodes: ["#60a5fa", "#22d3ee"],
    coreA: "#2563eb",
    coreB: "#22d3ee",
    glass: "#8fa3c8",
    additive: true,
    halo: 1,
    ring: 0.6,
    shadowOpacity: 0.55,
    fogFar: 22,
    alphaMul: 1,
    glow: 1,
  },
  light: {
    bg: "#f8f8f9",
    ribbonA: "#1d4ed8",
    ribbonB: "#0891b2",
    crest: 0.1,
    nodes: ["#2563eb", "#0e7490"],
    coreA: "#2563eb",
    coreB: "#22d3ee",
    glass: "#e6eefb",
    additive: false,
    halo: 0.55,
    ring: 0.32,
    shadowOpacity: 0.16,
    fogFar: 26,
    alphaMul: 1.15,
    glow: 1,
  },
};

/**
 * Development only: `?still` freezes the opening pose and renders a canvas twice the
 * size of the window, so scripts/hero-stills.mjs can capture it. Always 1 in production.
 */
export const OVERSCAN =
  process.env.NODE_ENV === "development" && typeof location !== "undefined" && new URLSearchParams(location.search).has("still") ? 2 : 1;
