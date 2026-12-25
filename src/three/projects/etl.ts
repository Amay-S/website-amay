import { rand } from "../stages";

/** PySpark ETL concept: six rough blocks, 24 pieces, up to four workers. Px from the area's top left; times in seconds. */
export const BLOCKS = 6;
export const PIECES = BLOCKS * 4;
export const MAX = 4;

/** How long one piece takes, and the time before the first and after the last one. */
const STEP = 0.36, SPLIT = 0.75, LAND = 0.6;
export const lane = (j: number, n: number) => j % n;
/** When a piece enters its worker, when it leaves it, and when it is in place. */
export function times(j: number, n: number) {
  const enter = SPLIT + Math.floor(j / n) * STEP;
  return { enter, leave: enter + STEP, land: enter + STEP + LAND };
}
export const total = (n: number) => times(PIECES - 1, n).land;

/** Each piece has a value; the output is sorted by it. */
export const WORTH = Array.from({ length: PIECES }, (_, j) => rand(j, 5));
export const RANK = WORTH.map((v) => WORTH.filter((o) => o < v).length);

/** `start`: performance.now() when the run began, or null. */
export type EtlData = { workers: number; start: number | null; done: boolean };

export function etlLayout(w: number, h: number) {
  const small = w < 480, low = h < 330, pile = { x: w * (small ? 0.19 : 0.2), y: h / 2, w: w * (small ? 0.36 : 0.36), h: h - (small ? 16 : 24) };
  const left = pile.x + pile.w / 2 + (small ? 10 : 26), laneH = (h - 8) / MAX, laneW = w - left - 4;
  const bw = Math.min(pile.w * 0.56, pile.h * 0.33, 138);
  return {
    small, low, pile, left, laneH, laneW, chip: Math.min(laneH * 0.32, small ? 22 : 30),
    gate: left + laneW * (small ? 0.56 : 0.54),
    lane: (i: number) => 4 + laneH * (i + 0.5),
    /** Rough blocks: uneven sizes, places and turns. */
    block(b: number) {
      const col = b % 2, row = Math.floor(b / 2);
      return {
        x: pile.x + (col - 0.5) * pile.w * 0.46 + (rand(b, 1) - 0.5) * pile.w * 0.1,
        y: pile.y + (row - 1) * pile.h * 0.31 + (rand(b, 2) - 0.5) * pile.h * 0.07 + (col - 0.5) * 14,
        w: bw * (0.76 + rand(b, 3) * 0.32), h: bw * (0.66 + rand(b, 4) * 0.34), r: (rand(b, 6) - 0.5) * 1.1, z: rand(b, 7) * 40,
      };
    },
  };
}
