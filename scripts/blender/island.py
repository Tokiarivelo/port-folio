"""Le sol de l'île, porté de app/engine/island.ts et noise.ts : les racines doivent épouser le terrain que dessine le site.
Les deux versions sont comparées par un test (tests/unit/tree.test.ts), grâce aux hauteurs témoins écrites dans le GLB."""
import numpy as np

WORLD_SEED = 20260
MASK = np.uint64(0xFFFFFFFF)


def _imul(a, b):
    return (np.asarray(a, np.uint64) * np.uint64(b)) & MASK


def _lattice(x, y, seed):
    x, y = (np.asarray(v, np.int64).astype(np.uint64) & MASK for v in (x, y))
    h = _imul(x, 0x1F123BB5) ^ _imul(y, 0x5F356495) ^ _imul(seed, 0x9E3779B9)
    h = _imul(h ^ (h >> np.uint64(15)), 0x85EBCA6B)
    h = _imul(h ^ (h >> np.uint64(13)), 0xC2B2AE35)
    return (h ^ (h >> np.uint64(16))).astype(np.float64) / 4294967296


def noise2(x, y, seed):
    i, j = np.floor(x), np.floor(y)
    u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    low = _lattice(i, j, seed) * (1 - u) + _lattice(i + 1, j, seed) * u
    high = _lattice(i, j + 1, seed) * (1 - u) + _lattice(i + 1, j + 1, seed) * u
    return low * (1 - v) + high * v


def fbm(x, y, seed, octaves=4):
    total, size, weight = 0.0, 0.5, 0.0
    for k in range(octaves):
        total = total + size * noise2(x, y, seed + k)
        weight += size
        x, y, size = x * 2.03, y * 2.03, size * 0.5
    return total / weight


def shore_radius(angle):
    return 13.5 + 7 * (fbm(np.cos(angle) * 1.6 + 5, np.sin(angle) * 1.6 + 5, WORLD_SEED, 3) - 0.35)


def ground_height(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float)
    away = np.hypot(x, z)
    reach = away / shore_radius(np.arctan2(z, x))
    mound = np.where(reach < 1, 1.75 * np.maximum(1 - reach * reach, 0) ** 0.8, -1.6 * np.minimum(1, (reach - 1) * 2.6))
    rough = (fbm(x * 0.32 + 40, z * 0.32 + 40, WORLD_SEED + 7) - 0.5) * 0.9 * np.minimum(1, np.maximum(0, 1.15 - reach) * 3)
    return mound + rough * np.minimum(1, away / 4)
