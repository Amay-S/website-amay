/**
 * Single source of truth for the 3D scene: camera, colors, timing and quality.
 * Tweak values here rather than in the scene components.
 */

export type Tier = "high" | "medium" | "low";
export type ThemeName = "dark" | "light";

export const QUALITY: Record<
  Tier,
  { pointsPerRibbon: number; dpr: [number, number]; bloom: boolean; transmission: boolean; shadows: boolean }
> = {
  high: { pointsPerRibbon: 7000, dpr: [1, 2], bloom: true, transmission: true, shadows: true },
  medium: { pointsPerRibbon: 4000, dpr: [1, 1.5], bloom: true, transmission: false, shadows: true },
  low: { pointsPerRibbon: 2000, dpr: [1, 1.25], bloom: false, transmission: false, shadows: false },
};

/** Starting tier from the screen size; the performance monitor then adapts it. */
export function initialTier(width: number): Tier {
  if (width < 640) return "low";
  if (width < 1024) return "medium";
  return "high";
}

/** Phones cap pixel ratio lower. */
export const MOBILE_DPR_CAP = 1.5;

export const CAMERA = { fov: 35, z: 10 };

export const TIMING = {
  introSeconds: 2.5,
  pulseEvery: [6, 8] as [number, number],
  pulseSeconds: 1.4,
  idleSpin: 0.12, // core rotation, rad/s
  flowSpeed: 1.6, // ribbon wave speed
};

/** Ribbon count and team nodes: 4 workstreams, 10 people each (40+ engineers). */
export const WORKSTREAMS = 4;
export const NODES_PER_STREAM = 10;

export const PALETTE: Record<
  ThemeName,
  {
    ribbonA: string; // far end of a ribbon
    ribbonB: string; // near the core
    crest: number; // brightness added on wave crests
    nodes: [string, string];
    coreInnerA: string;
    coreInnerB: string;
    glass: string;
    attenuation: string;
    edges: string;
    additive: boolean;
    bloom: number;
    shadowOpacity: number;
    fogFar: number;
    envIntensity: number;
    alphaMul: number;
    glow: number;
  }
> = {
  dark: {
    ribbonA: "#2563eb",
    ribbonB: "#22d3ee",
    crest: 0.55,
    nodes: ["#60a5fa", "#22d3ee"],
    coreInnerA: "#2563eb",
    coreInnerB: "#22d3ee",
    glass: "#566280",
    attenuation: "#60a5fa",
    edges: "#60a5fa",
    additive: true,
    bloom: 0.9,
    shadowOpacity: 0.55,
    fogFar: 22,
    envIntensity: 1,
    alphaMul: 1,
    glow: 2,
  },
  light: {
    ribbonA: "#1d4ed8",
    ribbonB: "#0e7490",
    crest: 0.25,
    nodes: ["#2563eb", "#0e7490"],
    coreInnerA: "#2563eb",
    coreInnerB: "#22d3ee",
    glass: "#dfe6f2",
    attenuation: "#93c5fd",
    edges: "#2563eb",
    additive: false,
    bloom: 0.35,
    shadowOpacity: 0.3,
    fogFar: 26,
    envIntensity: 1.4,
    alphaMul: 2.4,
    glow: 1.15,
  },
};
