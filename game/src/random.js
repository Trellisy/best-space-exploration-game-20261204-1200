// STARWARD SURVEY — deterministic randomness.
// One small seeded generator so the map, the starfield and every staged
// screenshot scene are identical on every load. No Math.random anywhere
// in world generation: the same seed always builds the same system.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll a value in [min, max) from a seeded generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one entry from a list, seeded.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A stable hash of a short string, used to seed per-body surface detail
// so a planet's craters never move between loads.
export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
