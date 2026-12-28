"""
Relief d'écorce, 1024 px, raccordable dans les deux sens : public/textures/ecorce.webp (gris : 0 = fond du sillon, 1 = crête).
Le moteur en tire normales, occlusion et rugosité au chargement (app/engine/bark.ts) : un seul fichier, pas de normales abîmées par la compression.

    ~/.venvs/bpy/bin/python scripts/blender/build_bark.py        (numpy et pillow)

FICHE  Vieux chêne : longues crêtes étroites et inégales, séparées de sillons profonds qui se divisent et se rejoignent ;
       fibres fines dans le sens de la pousse. V = sens de la pousse. Un carreau couvre 1,1 m.
"""
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 1024
rng = np.random.Generator(np.random.PCG64(20260))
v, u = np.meshgrid(np.arange(SIZE) / SIZE, np.arange(SIZE) / SIZE, indexing='ij')


def noise(fu, fv, x=u, y=v):
    """Bruit de valeur périodique : fu et fv mailles sur le carreau."""
    grid = rng.random((fv, fu))
    x, y = (x % 1) * fu, (y % 1) * fv
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = x - i, y - j
    a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    i, j = i % fu, j % fv
    k, m = (i + 1) % fu, (j + 1) % fv
    return (grid[j, i] * (1 - a) + grid[j, k] * a) * (1 - b) + (grid[m, i] * (1 - a) + grid[m, k] * a) * b


def cells(nu, nv, x, y):
    """Distance au bord de la cellule la plus proche (Worley périodique), cellules étirées dans le sens de la pousse."""
    offset = rng.random((nv, nu, 2)) * 0.86 + 0.07
    x, y = (x % 1) * nu, (y % 1) * nv
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    first = np.full(x.shape, 9.0)
    second = np.full(x.shape, 9.0)
    tone = np.zeros(x.shape)
    shades = rng.random((nv, nu))
    for dj in (-1, 0, 1):
        for di in (-1, 0, 1):
            cell = offset[(j + dj) % nv, (i + di) % nu]
            d = np.hypot(i + di + cell[..., 0] - x, j + dj + cell[..., 1] - y)
            nearer = d < first
            second = np.where(nearer, first, np.minimum(second, d))
            tone = np.where(nearer, shades[(j + dj) % nv, (i + di) % nu], tone)
            first = np.where(nearer, d, first)
    return second - first, tone


# Les sillons serpentent : le carreau est déformé avant le tirage.
wu = u + 0.060 * (noise(5, 3) - 0.5) + 0.034 * (noise(12, 8) - 0.5) + 0.012 * (noise(40, 20) - 0.5)
wv = v + 0.10 * (noise(7, 3) - 0.5) + 0.03 * (noise(20, 9) - 0.5)


def furrow(fu, fv, width):
    """Ligne où un bruit étiré passe par 0,5 : un sillon continu, qui se divise et se referme."""
    n = 0.72 * noise(fu, fv, wu, wv) + 0.28 * noise(fu * 2, fv * 2, wu, wv)
    return 1 - np.exp(-(np.abs(n - 0.5) / width) ** 1.1)


edge, tone = cells(9, 2, wu, wv + 0.12 * noise(9, 2))
deep = np.minimum(furrow(13, 2, 0.075), 0.35 + 0.65 * (1 - np.exp(-(edge * 4.5) ** 1.3)))
fine = furrow(30, 7, 0.07)
crack = furrow(16, 12, 0.03)
fibre = 0.6 * noise(170, 10, wu, wv) + 0.4 * noise(320, 26, wu, wv)
flake = 0.6 * noise(24, 14, wu, wv) + 0.4 * noise(60, 30, wu, wv)
height = deep * (0.50 + 0.14 * tone + 0.30 * flake) * (0.62 + 0.38 * fine) * (0.82 + 0.18 * crack) + 0.13 * fibre * (0.35 + 0.65 * deep)
height = (height - height.min()) / (height.max() - height.min())
out = Path(__file__).parents[2] / 'public' / 'textures' / 'ecorce.webp'
out.parent.mkdir(exist_ok=True)
Image.fromarray((height * 255).round().astype(np.uint8)).save(out, quality=62, method=6)
print(f'{out} : {out.stat().st_size / 1024:.0f} Ko')
