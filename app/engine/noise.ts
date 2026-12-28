/** Bruit de valeur 2D côté CPU, pour les formes (le grain des surfaces, lui, est dans les shaders). Pur. */
function lattice(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ Math.imul(seed, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise2(x: number, y: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = (x - i) * (x - i) * (3 - 2 * (x - i));
  const v = (y - j) * (y - j) * (3 - 2 * (y - j));
  const low = lattice(i, j, seed) + (lattice(i + 1, j, seed) - lattice(i, j, seed)) * u;
  const high = lattice(i, j + 1, seed) + (lattice(i + 1, j + 1, seed) - lattice(i, j + 1, seed)) * u;
  return low + (high - low) * v;
}

/** Octaves additionnées, dans [0, 1]. */
export function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let size = 0.5;
  let total = 0;
  for (let k = 0; k < octaves; k += 1) {
    sum += size * noise2(x, y, seed + k);
    total += size;
    x *= 2.03;
    y *= 2.03;
    size *= 0.5;
  }
  return sum / total;
}
