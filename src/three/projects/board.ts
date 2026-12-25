/**
 * The PMO Tracker sprint board: its rules and measurements, shared by the page (which
 * owns the cards) and the 3D scene (which draws them). Everything is in px, measured
 * from the board's top left corner. Generic on purpose: sample tasks, no real data.
 */
export const COLUMNS = ["Planned", "In progress", "In review", "Done"];
export const DONE = COLUMNS.length - 1;
export const TASKS = ["Task A", "Task B", "Task C", "Task D", "Task E", "Task F", "Task G", "Task H"];

/** Which column each card is in, and when it arrived there (later cards sit lower). */
export type Board = { cols: number[]; order: number[] };

/** The middle of a sprint: where the board starts and what Reset returns to. */
export const START: Board = { cols: [3, 3, 3, 2, 2, 1, 0, 0], order: [0, 1, 2, 3, 4, 5, 6, 7] };

/** The board as the page has it now, handed to the scene. */
export type BoardData = {
  state: Board;
  /** Cards still scattered around, waiting to be sorted. */
  loose: boolean[];
  /** Card being dragged and where its centre is, in board px. */
  drag: { card: number; x: number; y: number; over: number } | null;
  /** Card under the mouse. */
  hover: number | null;
};

export const doneCount = (b: Board) => b.cols.filter((c) => c === DONE).length;

export function moved(b: Board, card: number, col: number): Board {
  if (b.cols[card] === col) return b;
  const top = Math.max(...b.order) + 1;
  return { cols: b.cols.map((c, i) => (i === card ? col : c)), order: b.order.map((o, i) => (i === card ? top : o)) };
}

export function measure(w: number, h: number) {
  const small = w < 480;
  const gap = small ? 6 : 14, pad = small ? 4 : 10, head = small ? 36 : 52;
  const colW = (w - gap * 3) / 4, room = h - head - pad;
  const cardH = 48;
  const across = room / TASKS.length >= cardH + 2 ? 1 : 2; // little height: two cards side by side
  return { w, h, gap, pad, head, colW, room, cardH, across, cardW: (colW - pad * 2 - (across - 1) * 6) / across, pitch: small ? 54 : 60 };
}
export type Measure = ReturnType<typeof measure>;

export const columnX = (m: Measure, col: number) => col * (m.colW + m.gap) + m.colW / 2;
export const columnAt = (m: Measure, x: number) => Math.min(DONE, Math.max(0, Math.floor((x + m.gap / 2) / (m.colW + m.gap))));

/** Centre of every card. A full column closes up so that all eight still fit. */
export function places(b: Board, m: Measure) {
  return b.cols.map((col, i) => {
    const mates = b.cols.filter((c) => c === col).length;
    const at = b.cols.filter((c, j) => c === col && b.order[j] < b.order[i]).length;
    const pitch = Math.min(m.pitch, m.room / Math.ceil(mates / m.across));
    return {
      x: columnX(m, col) + ((at % m.across) - (m.across - 1) / 2) * (m.cardW + 6),
      y: m.head + m.cardH / 2 + Math.floor(at / m.across) * pitch,
    };
  });
}
