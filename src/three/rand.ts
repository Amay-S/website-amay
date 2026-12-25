/** A fixed random number from 0 to 1 for each pair. On its own, so page code can use it without loading Three.js. */
export const rand = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
