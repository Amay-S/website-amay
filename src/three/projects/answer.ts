/** Compliance Chatbot concept: generic questions, documents, pieces and access levels. Px from the area's top left. */
export const QUESTIONS = ["Question 1", "Question 2", "Question 3"];
export const LEVELS = ["Level 1", "Level 2", "Level 3"];
export const DOCS = ["Document 1", "Document 2", "Document 3", "Document 4"];
export const PER_DOC = 4;
export const PIECES = DOCS.length * PER_DOC;
/** Pieces that belong to each question's answer, and the access level each piece needs (1 to 3). */
export const MATCH = [[1, 4, 6, 11, 14], [0, 5, 7, 10, 13, 15], [2, 3, 8, 9, 12]];
export const NEEDS = [1, 1, 1, 2, 1, 2, 2, 1, 1, 1, 3, 3, 3, 2, 1, 3];

export const used = (q: number | null, level: number) => (q === null ? [] : MATCH[q].filter((p) => NEEDS[p] <= level));
export const locked = (q: number | null, level: number) => (q === null ? [] : MATCH[q].filter((p) => NEEDS[p] > level));

export type AnswerData = { q: number | null; level: number; doc: number | null };

export function answerLayout(w: number, h: number) {
  const small = w < 480, low = h < 330, cols = small ? 2 : 4, rows = DOCS.length / cols, gap = small ? 10 : 16;
  const docW = (w - gap * (cols - 1) - 6) / cols, docH = (h - gap * (rows - 1)) / rows, head = small ? 30 : low ? 32 : 46;
  const pitch = (docH - head - 6) / PER_DOC;
  return {
    small, low, docW, docH, head, pitch,
    pieceW: docW - (small ? 16 : 24), pieceH: Math.min(pitch - (small ? 6 : 12), 58),
    doc: (d: number) => ({ x: 3 + (d % cols) * (docW + gap) + docW / 2, y: Math.floor(d / cols) * (docH + gap) + docH / 2 }),
    piece(p: number) {
      const d = Math.floor(p / PER_DOC);
      return { x: 3 + (d % cols) * (docW + gap) + docW / 2, y: Math.floor(d / cols) * (docH + gap) + head + pitch * ((p % PER_DOC) + 0.5) - 2 };
    },
  };
}
