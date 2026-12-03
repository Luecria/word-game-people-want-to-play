// Mulberry32; simulation randomness never shares a stream with decoration.
export function createRandom(seed = 1) {
  let state = seed >>> 0;
  return () => {
    let value = state += 0x6d2b79f5;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}
export function seedFromText(text) {
  let seed = 2166136261;
  for (const c of text) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  return seed >>> 0;
}
// UTC avoids different boards on computers in different time zones.
export function dailyKey(date = new Date()) { return date.toISOString().slice(0, 10); }
export function randomSeed() {
  if (globalThis.crypto?.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
  return (Date.now() ^ Math.floor(performance.now() * 1000)) >>> 0;
}
