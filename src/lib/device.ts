import { useSyncExternalStore } from "react";

/**
 * Touch screens under 1024px get a page without live 3D: loops filmed from the same scenes
 * (components/Loop.tsx), and no Three.js at all until a project is opened. The boot script in
 * layout.tsx marks them `data-lite` before the first paint.
 *
 * Test switches in the address bar:
 *   ?debug=1    numbers on screen
 *   ?3d=0       still images only: no 3D and no loops
 *   ?lite=1|0   the phone version, or the desktop one, on any device
 */
const ask = typeof location === "undefined" ? new URLSearchParams() : new URLSearchParams(location.search);

export const flags = { debug: ask.get("debug") === "1", moving: ask.get("3d") !== "0" };

export const isLite = () => document.documentElement.hasAttribute("data-lite");
const never = () => () => {};
export const useLite = () => useSyncExternalStore(never, isLite, () => false);
