// Seeded RNG (mulberry32): the whole board is reproducible from one seed,
// and the seed travels inside undo snapshots so an undone refill replays
// exactly the same letters instead of rerolling new ones.
export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    get state() { return a; },
    set state(v) { a = v >>> 0; },
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(n) { return Math.floor(this.next() * n); },
    pick(str) { return str[this.int(str.length)]; },
  };
}
