/** Marks new text that is waiting for approval. Development server only, nothing in the built site. */
export const draftMark = process.env.NODE_ENV === "development" ? "rounded-sm outline-1 outline-offset-4 outline-dashed outline-warning" : "";
