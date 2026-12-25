/** Medical Doc Analyzer concept: a blank page, its generic blocks and the groups they sort into. Px from the area's top left. */
export const KINDS = ["Group A", "Group B", "Group C"];
/** Every block on the page: its row, where it starts and ends across the page (0 to 1), and its group. */
export const BLOCKS = [
  [0, 0.08, 0.5, 0], [0, 0.56, 0.9, 1], [1, 0.08, 0.36, 2], [1, 0.42, 0.92, 0], [2, 0.08, 0.6, 1], [2, 0.66, 0.92, 2],
  [3, 0.08, 0.3, 2], [3, 0.36, 0.84, 0], [4, 0.08, 0.46, 0], [4, 0.52, 0.92, 1], [5, 0.08, 0.38, 1], [5, 0.44, 0.76, 2],
].map(([row, from, to, kind]) => ({ row, from, to, kind }));
export const mid = (i: number) => (BLOCKS[i].from + BLOCKS[i].to) / 2;
/** Blocks the scanner has passed, for a position from 0 to 1. */
export const found = (s: number) => BLOCKS.map((_, i) => s >= mid(i));

export type ScanData = { at: number; pick: number | null; held: boolean };

export function scanLayout(w: number, h: number) {
  const small = w < 480, low = h < 330;
  const page = { x: small ? 18 : 26, y: small ? 6 : 12, w: Math.min(w * (small ? 0.43 : 0.42), h * 0.92), h: h - (small ? 12 : 24) };
  const left = page.x + page.w + (small ? 28 : w * 0.09), shelfW = w - left - (small ? 0 : 6), gap = small ? 8 : 14, shelfH = (page.h - gap * 2) / 3;
  const head = low ? 24 : 34, slot = (shelfW - (small ? 10 : 24)) / 4;
  return {
    small, low, page, left, shelfW, shelfH, slot,
    lineH: Math.min(18, page.h / 18), chipH: Math.min(small ? 30 : 46, shelfH - head - 8),
    scanX: (s: number) => page.x + page.w * s,
    onPage: (i: number) => ({ x: page.x + page.w * mid(i), y: page.y + page.h * (0.13 + BLOCKS[i].row * 0.148) }),
    shelf: (g: number) => ({ x: left + shelfW / 2, y: page.y + g * (shelfH + gap) + shelfH / 2 }),
    inShelf(i: number) {
      const g = BLOCKS[i].kind, rank = BLOCKS.slice(0, i).filter((b) => b.kind === g).length;
      return { x: left + shelfW / 2 + (rank - 1.5) * slot, y: page.y + g * (shelfH + gap) + head + (shelfH - head) / 2 - 3 };
    },
    head,
  };
}
