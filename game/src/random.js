// A small seeded random number generator: the same seed gives the same race,
// which is what makes the screenshot scenes repeatable. A 32-bit xorshift with
// a warm-up pass; the helpers below are the only randomness the game uses.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  function step() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }
  // Warm up so nearby seeds do not start alike.
  for (let i = 0; i < 16; i += 1) step();
  function next() {
    return step();
  }
  return {
    /** A float in [0, 1). */
    next,
    /** A float in [min, max). */
    range(min, max) {
      return min + next() * (max - min);
    },
    /** An integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** One element of an array. */
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
  };
}
