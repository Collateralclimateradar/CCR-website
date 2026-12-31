/** Small-sample statistics, used to keep chance out of the insights. */

function logFactorials(n: number): number[] {
  const f = [0];
  for (let i = 1; i <= n; i++) f.push(f[i - 1]! + Math.log(i));
  return f;
}

/** Two-sided Fisher exact test for a 2×2 table: aYes of aN against bYes of bN. */
export function fisher(aYes: number, aN: number, bYes: number, bN: number): number {
  const n = aN + bN, yes = aYes + bYes;
  const f = logFactorials(n);
  const logP = (x: number) =>
    f[aN]! + f[bN]! + f[yes]! + f[n - yes]! -
    (f[n]! + f[x]! + f[aN - x]! + f[yes - x]! + f[bN - yes + x]!);
  const seen = logP(aYes);
  let p = 0;
  for (let x = Math.max(0, yes - bN); x <= Math.min(aN, yes); x++) if (logP(x) <= seen + 1e-9) p += Math.exp(logP(x));
  return Math.min(1, p);
}

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Two-sided permutation test on the difference of means. Seeded, so the same data gives the same answer. */
export function permutation(a: number[], b: number[], rounds = 2000): number {
  const all = [...a, ...b];
  const total = all.reduce((x, y) => x + y, 0);
  const diff = (sumA: number) => Math.abs(sumA / a.length - (total - sumA) / b.length);
  const seen = diff(a.reduce((x, y) => x + y, 0));
  const rnd = seeded(all.length * 7919);
  let hits = 0;
  for (let r = 0; r < rounds; r++) {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const j = i + Math.floor(rnd() * (all.length - i));
      const t = all[i]!; all[i] = all[j]!; all[j] = t;
      s += all[i]!;
    }
    if (diff(s) >= seen - 1e-9) hits++;
  }
  return (hits + 1) / (rounds + 1);
}

/** Benjamini–Hochberg: which results survive after accounting for how many were tried. */
export function survivors<T extends { p: number }>(tests: T[], q = 0.05): T[] {
  const s = [...tests].sort((x, y) => x.p - y.p);
  let last = -1;
  s.forEach((t, i) => { if (t.p <= ((i + 1) / s.length) * q) last = i; });
  return s.slice(0, last + 1);
}
