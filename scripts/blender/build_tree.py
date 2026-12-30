"""
Les arbres-mondes.    ~/.venvs/bpy/bin/python scripts/blender/build_tree.py [canopee|glycine|bonsai|lucioles] [--preview dossier]    puis    pnpm tree:pack [nom]

CINQ FICHES. Sans nom : « cosmos », la version 1, décrite ci-dessous. Les autres suivent une croissance « souple » :
  - le squelette est lissé, et une branche quitte sa mère en Y, dans son élan, au lieu d'y être plantée de travers ;
  - la section décroît sans marche, les rameaux gardent tous leurs points ;
  - la couronne est faite de beaucoup de petits nuages qui se chevauchent, tirés le long d'un dôme.
  « canopee » : tronc court et puissant, grande ombrelle de 27 m, branches en arc sous la voûte.
  « glycine » : tronc penché en S, couronne basse et large d'où pendent des grappes.
  « bonsai » : un genévrier japonais (style moyogi) porté à 14 m. Tronc en S qui passe de 1,4 à 0,25 m de rayon, racines étalées,
    quatorze plateaux de feuillage séparés par du vide, une branche basse qui retombe à gauche, trois branches de bois mort (jin).
  « lucioles » : tronc court et massif sur un socle de racines, longues branches épaisses presque horizontales qui serpentent,
    couronne de 28 m en bouquets étagés, plus basse à gauche ; 2 600 points de lumière, en essaims le long des branches.

FICHE (mètres, Y vers le haut, origine au pied, au centre de l'île)
  Port        très vieil arbre de fable, penché : le tronc monte en S vers la droite, la couronne revient à gauche et l'équilibre
  Hauteur     14 au-dessus du sol ; couronne 21 de large, en nuages étagés séparés par de grands vides ; premières feuilles à 5
  Tronc       2,4 de diamètre au pied, évasé à 5 par les racines, 1,6 sous la fourche ; incliné de 35 degrés
  Cordes      chaque racine remonte le long du tronc, s'y enroule d'un demi-tour et finit dans une branche : un tronc tressé
  Branches    sept maîtresses, longues et sinueuses ; les deux basses courent presque à l'horizontale
  Racines     quatorze ; trois gagnent la rive et plongent dans le lac
  Lumières    420 points le long des branches fines : la guirlande de braises de la couronne
  Rayons      r^2,4 = somme des r^2,4 des rameaux portés, ramenée au rayon du tronc sous la fourche

ATTRIBUTS DE SOMMET (la croissance, phase 6, ne lit qu'eux)
  _SPREAD  vecteur de l'axe de la branche vers la surface : retiré, la branche se réduit à un fil invisible
  _GROW    x = instant de pousse (0 au pied, 1 au bout de chaque rameau), y = longueur depuis le pied / 32 m, z = occlusion, w = lueur des lumières proches
  _FLOW    sens de la pousse : l'écorce s'y aligne

Même graine, même version de Blender : même fichier, à l'octet près.
"""
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).parent))
from island import ground_height, shore_radius  # noqa: E402

SHEET = next((name for name in ('canopee', 'glycine', 'bonsai', 'lucioles') if name in sys.argv[1:]), 'cosmos')
SUPPLE = SHEET != 'cosmos'
OUT = Path(__file__).parents[2] / 'build' / ('tree.glb' if SHEET == 'cosmos' else f'{SHEET}.glb')
SEED = 20260
FLOWERS = 29
BASE = float(ground_height(0.0, 0.0))
STEP = 0.34
TIP_RADIUS = 0.013
FORK_RADIUS = {'cosmos': 0.98, 'canopee': 1.02, 'glycine': 0.86, 'bonsai': 0.62, 'lucioles': 0.92}[SHEET]
PIPE = 2.12 if SUPPLE else 2.4
#: Tronc : rayon sous la fourche, renflement du bas, évasement du pied.
GIRTH = {'cosmos': (0.74, 0.16, 0.52), 'canopee': (0.98, 0.22, 0.75), 'glycine': (0.66, 0.16, 0.55), 'bonsai': (0, 0, 0.62), 'lucioles': (1.02, 0.30, 1.15)}[SHEET]
#: Tours que font les cordes autour du tronc.
TWIST = {'bonsai': 1.9, 'lucioles': 1.35}.get(SHEET, 1.05)
#: Bois mort : points de passage au-dessus du sol, rayon au départ.
JINS = []
#: Longueur ajoutée à `_GROW.y` du bois mort : le matériau le reconnaît au-delà de 27 m.
DEAD = 28.0
#: Sous ce rayon, une branche est un tube simple ; au-dessus, elle est fondue dans la peau commune.
SKIN_RADIUS = 0.07
VOXEL = 0.045
SKIN_TRIANGLES = 48_000
ALONG_MAX = 40.0
LIGHTS = 2600 if SHEET == 'lucioles' else 420
#: Hauteur des premières feuilles au-dessus du sol.
LEAF_FLOOR = 2.0 if SHEET == 'lucioles' else 4.2

#: Les nuages de feuilles : centre au-dessus du sol, puis demi-axes. Les vides entre eux sont les trous de la couronne.
PADS = np.array([
    [-8.6, 6.0, 0.8, 2.2, 0.85, 2.0], [-6.3, 5.2, 2.6, 1.5, 0.65, 1.4], [-5.6, 7.6, -1.6, 2.2, 0.95, 2.0],
    [-6.6, 9.4, 0.9, 2.1, 0.95, 1.9], [-3.4, 10.8, -0.9, 2.4, 1.05, 2.1], [-2.4, 8.6, 3.0, 1.7, 0.75, 1.5],
    [0.6, 12.6, 0.4, 2.7, 1.1, 2.3], [3.6, 12.0, -1.8, 2.2, 1.0, 2.0], [6.0, 10.9, 0.9, 2.2, 0.95, 2.0],
    [3.4, 9.4, 3.6, 1.8, 0.8, 1.6], [8.6, 9.0, -0.9, 2.2, 0.95, 2.0], [10.3, 6.9, 1.0, 2.2, 0.85, 2.0],
    [7.9, 5.7, 2.9, 1.6, 0.65, 1.5], [7.0, 7.2, -3.6, 1.9, 0.85, 1.7], [-1.6, 8.6, -4.6, 2.2, 0.95, 1.9],
    [2.6, 8.7, -5.0, 2.0, 0.9, 1.8],
])
#: Branches maîtresses : départ sur le tronc, puis points de passage au-dessus du sol.
LIMBS = [
    (4.0, [[0.6, 5.2, 0.7], [-1.8, 5.5, 1.3], [-4.0, 4.7, 1.0], [-6.2, 4.9, 1.7], [-8.4, 5.6, 0.9]]),
    (4.4, [[4.4, 4.9, 0.6], [6.2, 4.7, 1.5], [7.8, 5.5, 1.3], [10.0, 6.4, 1.0]]),
    (5.0, [[1.2, 6.6, -0.5], [-0.8, 7.4, -1.3], [-2.8, 7.2, -1.2], [-4.4, 8.4, -0.5], [-6.3, 8.9, 0.6]]),
    (5.3, [[4.4, 6.4, -0.7], [5.4, 7.7, -1.4], [6.8, 8.0, -0.9], [8.3, 8.6, -0.9]]),
    (5.7, [[2.0, 7.4, 0.7], [0.7, 8.7, 0.5], [0.9, 10.2, 0.1], [-0.2, 11.2, -0.1], [0.5, 12.2, 0.3]]),
    (5.7, [[3.6, 7.3, 0.9], [4.7, 8.5, 1.4], [4.6, 9.7, 0.8], [5.9, 10.5, 0.8]]),
    (5.6, [[2.5, 7.0, -1.3], [1.4, 7.6, -2.8], [1.0, 8.2, -4.4]]),
]
#: Racines : cap en degrés (0 = droite, 90 = vers le visiteur), longueur, rayon. Les longues gagnent le lac.
ROOTS = [
    (74, 0, 0.36), (136, 0, 0.38), (22, 0, 0.32),
    (104, 6.0, 0.34), (48, 5.2, 0.28), (162, 6.6, 0.36), (186, 5.8, 0.33), (208, 6.2, 0.31), (232, 5.0, 0.28), (258, 5.2, 0.27),
    (288, 4.8, 0.27), (316, 5.2, 0.27), (338, 4.6, 0.25), (358, 5.4, 0.27),
]
#: Axe du tronc au-dessus du sol. Il penche, puis se redresse sous la fourche.
TRUNK = [[0, -0.7, 0], [0.05, 0, 0], [0.55, 1.3, 0.12], [1.5, 2.6, 0.18], [2.45, 3.8, 0.05], [2.85, 5.0, -0.12], [2.7, 6.0, 0.0]]

if SHEET == 'bonsai':
    TRUNK = [[0, -0.7, 0], [0.0, 0, 0], [0.75, 1.2, 0.15], [2.05, 2.4, 0.25], [2.55, 3.7, 0.0], [1.75, 5.0, -0.25], [0.55, 6.1, -0.1],
             [0.35, 7.3, 0.2], [1.25, 8.4, 0.25], [1.85, 9.5, 0.05]]
    PADS = np.array([
        [1.6, 12.0, 0.2, 3.1, 1.35, 2.5], [5.2, 10.1, -0.6, 2.2, 0.80, 1.9], [-2.7, 10.3, 0.5, 2.3, 0.85, 1.9],
        [-6.2, 8.3, 0.9, 2.7, 0.85, 2.2], [7.6, 7.7, 0.9, 2.5, 0.80, 2.0], [-1.0, 8.1, 3.0, 1.7, 0.62, 1.4],
        [1.0, 9.2, -3.9, 2.5, 0.90, 1.9], [4.8, 7.5, -3.6, 1.9, 0.70, 1.6], [-4.2, 7.1, -3.2, 2.0, 0.72, 1.7],
        [-7.9, 5.6, 1.2, 2.3, 0.75, 1.9], [-10.0, 4.3, 1.6, 1.5, 0.60, 1.3], [9.4, 5.5, 0.2, 2.0, 0.68, 1.7], [4.3, 6.7, 3.2, 1.5, 0.55, 1.3],
        [-4.4, 4.9, 1.9, 1.3, 0.50, 1.1],
    ])
    LIMBS = [
        (3.2, [[1.0, 3.9, 1.1], [-1.6, 4.7, 1.7], [-4.0, 4.2, 1.3], [-6.1, 5.0, 1.7], [-7.9, 5.0, 1.2], [-9.8, 3.9, 1.6]]),
        (3.6, [[4.0, 4.4, 0.7], [5.6, 5.0, 1.3], [7.4, 4.5, 0.5], [9.3, 5.1, 0.2]]),
        (4.4, [[0.3, 5.4, 0.9], [-2.2, 5.6, 1.4], [-4.3, 7.0, 1.1], [-6.2, 7.8, 0.9]]),
        (4.6, [[2.7, 5.4, 1.6], [3.4, 5.6, 2.5], [4.2, 6.3, 3.1]]),
        (4.9, [[3.0, 5.9, -1.6], [3.4, 6.6, -2.7], [4.7, 7.1, -3.5]]),
        (5.2, [[2.8, 5.9, 0.5], [4.3, 6.8, 1.1], [6.0, 6.7, 0.6], [7.5, 7.3, 0.9]]),
        (5.5, [[-0.6, 6.1, -1.4], [-2.4, 6.0, -2.3], [-4.1, 6.7, -3.2]]),
        (5.8, [[0.0, 6.5, 1.4], [-0.9, 7.0, 2.2], [-1.0, 7.7, 3.0]]),
        (6.2, [[0.4, 7.0, -1.4], [1.3, 7.8, -2.7], [1.0, 8.7, -3.9]]),
        (7.3, [[-0.6, 8.2, 0.5], [-1.3, 9.3, 0.0], [-2.7, 9.9, 0.5]]),
        (8.2, [[2.4, 8.6, -0.2], [3.5, 9.4, -0.9], [5.2, 9.7, -0.6]]),
        (9.4, [[1.9, 10.5, 0.1], [1.2, 11.3, 0.4], [1.8, 12.2, 0.2]]),
    ]
    JINS = [
        ([[2.4, 3.2, 0.2], [3.4, 3.35, 0.9], [4.3, 3.15, 1.5], [5.2, 3.35, 2.0], [6.0, 3.95, 2.3]], 0.27),
        ([[0.4, 6.4, 0.0], [-0.6, 6.7, 0.6], [-1.5, 7.2, 0.8], [-2.3, 7.4, 1.2]], 0.17),
        ([[1.9, 9.2, 0.1], [2.8, 9.9, 0.9], [3.2, 10.9, 1.3], [3.9, 11.4, 2.0]], 0.13),
    ]

if SHEET == 'lucioles':
    TRUNK = [[0, -0.7, 0], [0.0, 0, 0], [0.45, 1.1, 0.10], [1.35, 2.3, 0.18], [1.95, 3.4, 0.05], [1.75, 4.5, -0.10], [1.35, 5.4, 0.0]]
    PADS = np.array([
        [-12.0, 4.2, 1.3, 2.1, 0.95, 1.9], [-9.6, 5.6, 0.6, 2.4, 1.05, 2.1], [-7.0, 6.3, 2.3, 1.9, 0.85, 1.7], [-10.4, 7.6, 0.4, 2.3, 1.05, 2.0],
        [-7.6, 9.0, -0.4, 2.6, 1.15, 2.2], [-4.6, 8.6, 1.4, 2.0, 0.95, 1.8], [-4.4, 11.6, 0.2, 2.7, 1.20, 2.3], [-1.4, 12.6, 0.0, 2.6, 1.20, 2.2],
        [1.6, 11.7, 0.8, 2.2, 1.05, 2.0], [-1.2, 9.6, 2.9, 1.9, 0.85, 1.6], [4.6, 11.0, -0.4, 2.3, 1.05, 2.0], [6.6, 8.6, 1.0, 2.3, 0.95, 2.0],
        [9.6, 9.2, -0.7, 2.3, 1.00, 2.0], [12.2, 8.0, 0.6, 2.2, 0.95, 1.9], [14.4, 6.2, 0.9, 1.9, 0.85, 1.7], [10.4, 6.2, 2.4, 1.8, 0.80, 1.6],
        [8.4, 4.4, 2.8, 1.7, 0.72, 1.5], [0.4, 9.0, -4.6, 2.4, 1.00, 2.0], [6.2, 7.8, -4.4, 2.2, 0.95, 1.9], [-5.2, 7.6, -3.8, 2.2, 0.95, 1.9],
    ])
    LIMBS = [
        (3.5, [[0.6, 4.7, 0.9], [-1.8, 5.2, 1.3], [-4.2, 4.6, 1.0], [-6.6, 4.9, 1.7], [-9.0, 4.4, 1.0], [-11.6, 3.7, 1.4]]),
        (4.2, [[0.2, 5.9, -0.4], [-2.2, 6.6, -0.6], [-4.6, 6.3, 0.1], [-7.2, 7.2, -0.2], [-9.8, 7.0, 0.5]]),
        (4.9, [[0.7, 6.7, 0.3], [0.2, 8.2, 0.0], [-1.4, 9.3, 0.4], [-3.0, 10.4, 0.0], [-4.6, 11.0, 0.3]]),
        (5.1, [[2.0, 6.8, 0.2], [3.2, 7.9, 0.7], [3.0, 9.3, 0.2], [4.4, 10.3, -0.2]]),
        (3.7, [[3.6, 4.8, 0.6], [5.6, 4.6, 1.4], [7.6, 5.4, 1.0], [9.8, 6.2, 1.3], [12.0, 5.7, 0.6], [14.0, 5.6, 1.0]]),
        (3.2, [[3.2, 3.9, 1.4], [5.2, 3.5, 2.2], [7.0, 3.9, 2.5], [8.8, 3.8, 2.9]]),
        (4.4, [[3.4, 5.9, -0.6], [5.2, 7.0, -1.2], [7.2, 7.3, -0.5], [9.6, 8.5, -0.7], [11.8, 7.4, 0.4]]),
        (4.3, [[1.8, 5.9, -1.6], [0.8, 7.1, -3.0], [0.5, 8.3, -4.4]]),
        (4.0, [[2.9, 5.2, -1.5], [4.4, 5.9, -3.2], [6.0, 7.1, -4.3]]),
        (4.6, [[0.3, 6.0, -1.3], [-2.0, 6.3, -2.8], [-4.8, 7.0, -3.7]]),
        (4.7, [[1.0, 6.3, 1.4], [-0.2, 7.6, 2.0], [-1.0, 8.9, 2.8]]),
    ]
    ROOTS = [
        (74, 0, 0.50), (150, 0, 0.52), (14, 0, 0.48),
        (92, 7.6, 0.44), (108, 8.4, 0.50), (128, 8.0, 0.46), (52, 8.2, 0.48), (34, 7.8, 0.46), (170, 8.6, 0.50), (186, 7.6, 0.42), (-4, 8.4, 0.48),
        (208, 7.4, 0.42), (232, 6.6, 0.38), (258, 6.4, 0.36), (284, 6.4, 0.36), (310, 6.8, 0.38), (334, 7.4, 0.42),
    ]

rng = np.random.Generator(np.random.PCG64(SEED))
started = time.time()


def dome(rings, centre, depth, size):
    """Des petits nuages le long d'un dôme : (rayon, nombre, hauteur) par rang. Tailles et places inégales, quelques trous."""
    out = []
    for ring, (far, count, high) in enumerate(rings):
        turn = rng.uniform(0, 6.28)
        for k in range(count):
            a = turn + (k + rng.uniform(-0.24, 0.24)) / count * 2 * np.pi
            r = far * rng.uniform(0.86, 1.12)
            big = rng.uniform(0.78, 1.25)
            x = centre[0] + np.cos(a) * r
            y = high + 0.55 * np.sin(2 * a + 1 + ring) + rng.uniform(-0.45, 0.45)
            out.append([x, y, centre[1] + np.sin(a) * r * depth, size * big, size * 0.46 * big * rng.uniform(0.85, 1.2), size * big * 0.92])
    return np.array(out)


def arcs(count, start, reach, high, lean, bow):
    """Des branches maîtresses en arc : elles montent dans l'élan du tronc, s'ouvrent, ondulent, puis relèvent le bout."""
    out = []
    turn = rng.uniform(0, 0.4)
    top = np.asarray(TRUNK, float)
    for k in range(count):
        a = turn + k * 2.39996
        up = start[0] + (start[1] - start[0]) * (k / max(count - 1, 1))
        foot = np.array([np.interp(up, top[:, 1], top[:, i]) for i in range(3)])
        far = rng.uniform(*reach) * (0.78 + 0.22 * abs(np.cos(a)))
        tall = rng.uniform(*high) * (1 if k % 3 else 1.12)
        sway, side = rng.uniform(-1, 1) * bow, np.array([-np.sin(a), 0, np.cos(a)])
        way = np.array([np.cos(a), 0, np.sin(a) * 0.8])
        sway = np.sign(sway) * max(abs(sway), 0.45 * bow)
        dip = rng.uniform(0.35, 0.75)
        path = []
        for t in (0.10, 0.24, 0.42, 0.62, 0.82, 1.0):
            rise = (tall - up) * (0.72 * t ** 0.9 + 0.28 * t ** 3) + dip * np.sin(t * 6.6 + 0.4) * t ** 0.5 * (1 - 0.5 * t)
            path.append(foot + way * far * t ** 1.1 + [lean * t, rise, 0] + side * sway * (np.sin(t * 5.4) + 0.32 * np.sin(t * 11.5 + k)) * t ** 0.7)
        out.append((up, path))
    return out


if SHEET == 'canopee':
    TRUNK = [[0, -0.7, 0], [0.0, 0, 0], [0.18, 1.1, 0.06], [0.55, 2.2, 0.10], [0.85, 3.3, 0.02], [0.80, 4.5, -0.05], [0.95, 5.6, 0.0]]
    PADS = dome([(1.4, 3, 12.5), (4.9, 7, 11.9), (8.3, 10, 10.3), (10.9, 11, 7.9)], (0.8, -0.3), 0.72, 2.25)
    LIMBS = arcs(8, (2.7, 5.4), (6.8, 9.8), (7.8, 9.8), 0.2, 2.1)
elif SHEET == 'glycine':
    TRUNK = [[0, -0.7, 0], [0.0, 0, 0], [0.55, 1.0, 0.18], [1.55, 1.95, 0.26], [2.25, 3.0, 0.10], [2.15, 4.1, -0.10], [1.75, 5.2, -0.05], [1.95, 6.2, 0.0]]
    PADS = dome([(1.3, 3, 11.4), (4.5, 6, 10.7), (7.6, 9, 9.0), (10.3, 9, 6.9)], (0.4, 0.0), 0.70, 1.95)
    LIMBS = arcs(8, (3.1, 6.0), (6.2, 9.4), (7.0, 9.2), -0.7, 2.4)


def log(text):
    print(f'[{time.time() - started:5.1f} s] {text}', flush=True)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def spline(points, step):
    """Catmull-Rom passant par tous les points, puis pas régulier."""
    p = np.asarray(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, 24, endpoint=False)[:, None]
    parts = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
             for a, b, c, d in zip(p, p[1:], p[2:], p[3:])]
    fine = np.vstack([*parts, p[-2:-1]])
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(fine, axis=0), axis=1))]
    at = np.linspace(0, length[-1], max(3, round(length[-1] / step) + 1))
    return np.column_stack([np.interp(at, length, fine[:, k]) for k in range(3)])


def wander(points, amount, scale=1.1):
    """Le bois ne pousse jamais droit : écart lent, nul aux deux bouts."""
    n = len(points)
    s = np.arange(n) * STEP / scale
    phase = rng.uniform(0, 6.28, (3, 3))
    ends = np.minimum(1, np.minimum(np.arange(n), n - 1 - np.arange(n)) / 4)
    shift = sum(np.sin(s[:, None] * (1.7 ** k) * 2 + phase[k]) / (1.4 ** k) for k in range(3))
    return points + shift * amount * ends[:, None]


# ---------------------------------------------------------------- squelette
class Skeleton:
    def __init__(self):
        self.pos, self.parent = [], []

    def add(self, point, parent):
        self.pos.append(np.asarray(point, float))
        self.parent.append(parent)
        return len(self.pos) - 1

    def chain(self, points, parent):
        ids = []
        for point in points:
            parent = self.add(point, parent)
            ids.append(parent)
        return ids


wood = Skeleton()
trunk = spline(TRUNK, 0.12) + [0, BASE, 0]
trunk_ids = wood.chain(trunk, -1)
trunk_rise = trunk[:, 1] - BASE
trunk_height = float(trunk_rise[-1])
limb_ids, limb_chains = [], []
for start, path in LIMBS:
    origin = trunk_ids[int(np.argmin(abs(trunk_rise - start)))]
    points = np.asarray(path, float) + [0, BASE, 0]
    line = wander(spline([wood.pos[origin], *points], STEP), 0.10 if SUPPLE else 0.15, 1.5)
    ids = wood.chain(line[1:], origin)
    limb_chains.append(ids)
    limb_ids += ids[len(ids) // 4 if SUPPLE else len(ids) * 2 // 5:]


def in_pads(count):
    """Points d'attraction : surtout vers le dessus et le bord des nuages, là où une feuille trouve la lumière."""
    share = PADS[:, 3] * PADS[:, 5]
    pick = rng.choice(len(PADS), count, p=share / share.sum())
    direction = unit(rng.normal(size=(count, 3)))
    direction[:, 1] = np.where(direction[:, 1] < -0.25, -direction[:, 1] * 0.6, direction[:, 1])
    radius = rng.uniform(0.25, 1, count) ** 0.45
    lumpy = 1 + 0.16 * np.sin(direction[:, 0] * 5 + pick) * np.sin(direction[:, 2] * 5 + 2 * pick)
    return PADS[pick, :3] + [0, BASE, 0] + direction * PADS[pick, 3:] * (radius * lumpy)[:, None]


def colonise(tree, seeds, targets, reach, kill, step, rounds=140):
    """Chaque point attire le bout de branche le plus proche ; atteint, il disparaît (Runions, 2007)."""
    alive = np.ones(len(targets), bool)
    active = list(seeds)
    for _ in range(rounds):
        if not alive.any():
            break
        nodes = np.array([tree.pos[i] for i in active])
        distance, nearest = cKDTree(nodes).query(targets[alive])
        ok = distance < reach
        if not ok.any():
            break
        pull = np.zeros_like(nodes)
        np.add.at(pull, nearest[ok], unit(targets[alive][ok] - nodes[nearest[ok]]))
        moving = np.unique(nearest[ok])
        born = []
        for k in moving:
            node = active[k]
            parent = tree.parent[node]
            along = unit(tree.pos[node] - tree.pos[parent])
            heading = unit(unit(pull[k]) + (1.25 if SUPPLE else 0.6) * along + rng.normal(0, 0.12 if SUPPLE else 0.2, 3) + [0, 0.06, 0])
            born.append(tree.add(tree.pos[node] + heading * step, node))
        active += born
        reached, _ = cKDTree(np.array([tree.pos[i] for i in born])).query(targets)
        before = alive.sum()
        alive &= reached > kill
        if alive.sum() == before and len(born) < 3:
            break


targets = in_pads(9500 if SUPPLE else 7500)
colonise(wood, limb_ids, targets, 9.0, 0.42, STEP)


def soften(tree, fixed, rounds=9):
    """Ôte les angles : chaque branche part de sa mère deux nœuds plus bas, dans le même élan, puis tout le squelette se détend."""
    pos, parent = np.array(tree.pos), np.array(tree.parent)
    n = len(pos)

    def heirs():
        size = np.ones(n)
        for i in range(n - 1, -1, -1):
            if parent[i] >= 0:
                size[parent[i]] += size[i]
        main = np.full(n, -1)
        for i in range(n):
            p = parent[i]
            if p >= 0 and (main[p] < 0 or size[i] > size[main[p]]):
                main[p] = i
        return size, main

    size, main = heirs()
    for i in range(n):
        p = parent[i]
        if p < 0 or p in fixed or main[p] == i or size[i] < 3:
            continue
        g = parent[p]
        if g < 0 or g in fixed:
            continue
        g = parent[g] if parent[g] >= 0 and parent[g] not in fixed else g
        pos[i] = pos[p] * 0.6 + pos[i] * 0.4
        parent[i] = g
    size, main = heirs()
    free = np.array([i not in fixed and parent[i] >= 0 and main[i] >= 0 for i in range(n)])
    for _ in range(rounds):
        middle = (pos[np.maximum(parent, 0)] + pos[np.maximum(main, 0)]) / 2
        pos = np.where(free[:, None], pos * 0.45 + middle * 0.55, pos)
    # Le poids : loin du tronc, le bois fin retombe un peu entre deux élans.
    tree.pos, tree.parent = list(pos), [int(p) for p in parent]


if SUPPLE:
    soften(wood, set(trunk_ids))
log(f'{len(wood.pos)} nœuds de bois')

roots = Skeleton()
for heading, length, radius in ROOTS:
    angle = np.radians(heading)
    lake = length == 0
    length = float(shore_radius(angle)) + 1.6 if lake else length
    n = round(length / 0.22)
    s = np.linspace(0, 1, n)
    swing = np.radians((9 if lake else 20) * (0.7 if SUPPLE else 1)) * np.sin(s * (8 if lake else 5) * (0.7 if SUPPLE else 1) + rng.uniform(0, 6)) * np.minimum(1, s * 4)
    swing += (0.35 if SUPPLE else 1) * np.radians(2.6 if lake else 6) * np.sin(s * (23 if lake else 13) + rng.uniform(0, 6)) * np.minimum(1, s * 6)
    away = 0.75 + s * length
    x, z = np.cos(angle + swing) * away, np.sin(angle + swing) * away
    # La racine descend du contrefort, court à moitié enfouie, disparaît par endroits puis s'enfonce.
    size = (radius * (1 - s) ** 0.6 * (1 + 0.16 * np.sin(s * length * 2.6 + heading)) + 0.045) * np.minimum(1, 0.5 + away * 0.5)
    rise = 1.55 * np.exp(-(away - 0.75) / 1.05)
    dip = (0.55 + 0.35 * np.sin(s * 13 + heading)) * np.minimum(1, s * 3)
    y = ground_height(x, z) + rise + size * (0.45 - dip * (0.75 if lake else 0.6)) - (0 if lake else 0.35 * s ** 3)
    ids = roots.chain(np.column_stack([x, y, z]), -1)
    roots.pos_radius = getattr(roots, 'pos_radius', {})
    roots.pos_radius.update(zip(ids, size))
    for fork in range(3 if lake else 2):  # radicelles
        at = ids[int(n * rng.uniform(0.18, 0.6))]
        side = rng.choice([-1, 1])
        origin, r0 = roots.pos[at], roots.pos_radius[at] * 0.62
        m = int(rng.integers(6, 12))
        course = np.arctan2(origin[2], origin[0]) + side * rng.uniform(0.5, 1.0)
        point, parent = origin.copy(), at
        for k in range(1, m + 1):
            course -= side * 0.05
            point = point + [np.cos(course) * 0.2, 0, np.sin(course) * 0.2]
            r = r0 * (1 - k / (m + 1)) + 0.015
            point[1] = ground_height(point[0], point[2]) + r * (0.35 - 1.2 * k / m)
            parent = roots.add(point, parent)
            roots.pos_radius[parent] = r


def analyse(tree, radii=None):
    pos, parent = np.array(tree.pos), np.array(tree.parent)
    n = len(pos)
    children = [[] for _ in range(n)]
    for i, p in enumerate(parent):
        if p >= 0:
            children[p].append(i)
    step = np.where(parent >= 0, np.linalg.norm(pos - pos[np.maximum(parent, 0)], axis=1), 0)
    along = np.zeros(n)
    for i in range(n):  # un parent précède toujours ses enfants
        if parent[i] >= 0:
            along[i] = along[parent[i]] + step[i]
    ahead, tips = np.zeros(n), np.zeros(n)
    for i in range(n - 1, -1, -1):
        tips[i] = max(tips[i], 1)
        if parent[i] >= 0:
            ahead[parent[i]] = max(ahead[parent[i]], ahead[i] + step[i])
            tips[parent[i]] += tips[i]
    grow = np.zeros(n)
    for i in range(n):
        if parent[i] >= 0:
            g = grow[parent[i]]
            grow[i] = g + (1 - g) * step[i] / max(step[i] + ahead[i], 1e-6)
    if radii is None:
        # Section conservée à chaque fourche ; le dernier mètre et demi s'effile jusqu'au rameau.
        radius = np.maximum(TIP_RADIUS, FORK_RADIUS * (tips / tips.max()) ** (1 / PIPE) * np.minimum(1, ahead / 2.2) ** 0.7)
    else:
        radius = np.array([radii[i] for i in range(n)])
    return dict(pos=pos, parent=parent, children=children, along=along, grow=grow, radius=radius, tips=tips)


dead, dead_radius = Skeleton(), {}
for path, thick0 in JINS:
    line = wander(spline(np.asarray(path, float) + [0, BASE, 0], 0.16), 0.05, 0.7)
    for k, i in enumerate(dead.chain(line, -1)):
        dead_radius[i] = thick0 * (1 - k / len(line)) ** 0.75 * (1 + 0.12 * np.sin(k * 0.9)) + 0.012
W, R = analyse(wood), analyse(roots, roots.pos_radius)
h = W['pos'][trunk_ids, 1] - BASE
W['radius'][trunk_ids] = GIRTH[0] + GIRTH[1] * np.clip(1 - h / 4, 0, 1) + GIRTH[2] * np.exp(-np.maximum(h, 0) / 0.9)
if SHEET == 'bonsai':
    W['radius'][trunk_ids] += np.interp(h, [0, 1.5, 3.2, 5.0, 7.0, 9.5], [0.86, 0.86, 0.80, 0.56, 0.38, 0.20])
if SHEET in ('bonsai', 'lucioles'):  # une vieille branche basse est épaisse même si elle porte peu
    for ids in limb_chains:
        t = np.linspace(0, 1, len(ids))
        W['radius'][ids] = np.maximum(W['radius'][ids], (0.13 + (0.045 if SHEET == 'lucioles' else 0.030) * STEP * len(ids)) * (1 - t) ** 0.7 + 0.03)
# Les départs de branche s'évasent dans le tronc au lieu d'y être plantés.
for i in range(len(W['pos'])):
    p = W['parent'][i]
    if p >= 0 and i not in trunk_ids:
        W['radius'][i] = min(W['radius'][i], W['radius'][p] * 0.94)
if SUPPLE:  # la section change en douceur, sans anneau ni marche
    heir = np.array([max(kids, key=lambda k: W['tips'][k]) if kids else i for i, kids in enumerate(W['children'])])
    still = np.isin(np.arange(len(heir)), trunk_ids)
    for _ in range(10):
        soft = 0.5 * W['radius'] + 0.25 * (W['radius'][np.maximum(W['parent'], 0)].clip(max=W['radius'] * 1.6) + W['radius'][heir])
        W['radius'] = np.where(still, W['radius'], np.maximum(soft, TIP_RADIUS))
trees = [W, R]
if JINS:
    J = analyse(dead, dead_radius)
    J['along'], J['grow'] = J['along'] + DEAD, 0.45 + 0.3 * J['grow']
    trees.append(J)
R['grow'] = 0.42 * R['grow']  # elles ont fini de courir quand le tronc commence à fourcher
log(f"rayon maximal {W['radius'].max():.2f} m, {int(W['tips'].max())} rameaux")


# ---------------------------------------------------------------- peau
def chains(tree):
    """Découpe l'arbre en fils : chaque nœud continue dans son enfant le plus gros."""
    out = []
    heads = [i for i, p in enumerate(tree['parent']) if p < 0]
    while heads:
        node = heads.pop()
        parent = tree['parent'][node]
        line = [node] if parent < 0 else [parent, node]
        while tree['children'][node]:
            kids = sorted(tree['children'][node], key=lambda k: (-tree['radius'][k], k))
            heads += kids[1:]
            node = kids[0]
            line.append(node)
        out.append(line)
    return out


def frames(points):
    """Repères transportés sans torsion le long d'une courbe."""
    tangent = unit(np.gradient(points, axis=0))
    side = unit(np.cross(tangent[0], [0.31, 0.2, 0.93]))
    out = []
    for t in tangent:
        side = unit(side - t * side.dot(t))
        out.append((side, np.cross(t, side)))
    return tangent, out


def tube(points, radius, sides, shape=None, cap=True):
    tangent, basis = frames(points)
    angle = np.arange(sides) / sides * 2 * np.pi
    rings = []
    for i, (u, v) in enumerate(basis):
        r = radius[i] * (shape(i, angle) if shape else 1)
        rings.append(points[i] + (np.cos(angle) * r)[:, None] * u + (np.sin(angle) * r)[:, None] * v)
    vertices = np.vstack(rings)
    faces = []
    for i in range(len(points) - 1):
        a = i * sides + np.arange(sides)
        b = i * sides + (np.arange(sides) + 1) % sides
        faces.append(np.column_stack([a, b, b + sides, a + sides]))
    faces = np.vstack(faces)
    lids = [list(range(sides))[::-1], list(range(len(vertices) - sides, len(vertices)))] if cap else []
    return vertices, faces, lids


def trunk_tube():
    """Le cœur du tronc, à peine cannelé : ce sont les cordes posées dessus qui lui donnent sa forme."""
    points, radius = W['pos'][trunk_ids], W['radius'][trunk_ids]

    def shape(i, angle):
        turn = np.pi * np.clip(trunk_rise[i] / trunk_height, 0, 1)
        return 0.76 + 0.10 * np.abs(np.cos(2.5 * (angle - turn)))

    return tube(points, radius, 48, shape)


def cords():
    """Chaque racine remonte : elle s'enroule d'un demi-tour autour du tronc penché et s'y fond sous la fourche."""
    points, radius = W['pos'][trunk_ids], W['radius'][trunk_ids]
    tangent, basis = frames(points)
    out = []
    for number, (heading, _, size) in enumerate(ROOTS):
        slim = radius / radius[int(np.argmin(abs(trunk_rise - 1.5)))] if SHEET == 'bonsai' else np.ones(len(radius))
        low = int(np.argmin(abs(trunk_rise - 0.6)))
        top = len(points) - 1 - (number * 5) % 14
        at = np.arange(low, top, 3)
        angle = np.radians(heading) + np.pi * TWIST * (trunk_rise[at] / trunk_height) ** 1.15 + 0.10 * np.sin(trunk_rise[at] * 2.1 + number)
        line = []
        for i, a in zip(at, angle):
            u, v = basis[i]
            way = np.array([np.cos(a), 0, np.sin(a)])
            way = unit(way - tangent[i] * way.dot(tangent[i]))
            line.append(points[i] + way * radius[i] * (0.92 + 0.10 * np.sin(trunk_rise[i] * 1.7 + number * 2.4)))
        fade = np.linspace(0, 1, len(at))
        out.append(tube(np.array(line), size * np.minimum(slim[at], 1.15) * (1.12 - 0.50 * fade) * (1 + 0.10 * np.sin(fade * 11 + number)), 12))
    return out


def to_blender(name, pieces):
    """Assemble des morceaux (sommets, faces, couvercles) dans un objet ; Blender a Z vers le haut."""
    vertices, faces, offset = [], [], 0
    for v, f, lids in pieces:
        vertices.append(v)
        faces += (f + offset).tolist() + [[i + offset for i in lid] for lid in lids]
        offset += len(v)
    v = np.vstack(vertices)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.column_stack([v[:, 0], -v[:, 2], v[:, 1]]).tolist(), [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def positions(mesh):
    p = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3).astype(float)
    return np.column_stack([p[:, 0], p[:, 2], -p[:, 1]])


def move(mesh, p):
    mesh.vertices.foreach_set('co', np.column_stack([p[:, 0], -p[:, 2], p[:, 1]]).astype(np.float32).ravel())
    mesh.update()


def apply(obj, kind, **options):
    modifier = obj.modifiers.new(kind, kind)
    for key, value in options.items():
        setattr(modifier, key, value)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def triangles(mesh):
    mesh.calc_loop_triangles()
    return len(mesh.loop_triangles)


bpy.ops.wm.read_factory_settings(use_empty=True)
thick, thin = [trunk_tube(), *cords()], []
in_trunk = set(trunk_ids)
for tree in trees:
    for line in chains(tree):
        if tree is W and in_trunk.issuperset(line):
            continue
        radius = tree['radius'][line].copy()
        points = tree['pos'][line].copy()
        if tree['parent'][line[0]] >= 0 or tree is W:
            radius[0] = min(radius[0], radius[1] * 1.35)
        if tree is W and line[0] in in_trunk and line[1] in in_trunk:
            continue
        big = int(np.sum(np.cumprod(radius >= SKIN_RADIUS))) if tree is W else len(line)
        if big >= 3:
            thick.append(tube(points[:big], radius[:big], 14))
        first = max(0, big - 2) if big >= 3 else 0
        if len(line) - first >= 2:
            rest, r = points[first:], radius[first:].copy()
            if big < 3 or tree is W:
                r[-1] *= 0.35
                keep = np.r_[np.arange(0, len(rest) - 1, 2 if len(rest) > 5 and (not SUPPLE or r[0] < 0.030) else 1), len(rest) - 1]
                thin.append(tube(rest[keep], r[keep], 5 if r[0] > 0.035 else 4 if r[0] > 0.02 else 3, cap=False))

skin = to_blender('WT_Tree_Wood', thick)
apply(skin, 'REMESH', mode='VOXEL', voxel_size=VOXEL, adaptivity=0)
log(f'peau : {triangles(skin.data)} triangles')
apply(skin, 'SMOOTH', factor=0.5, iterations=7)


# ---------------------------------------------------------------- axe, pousse et relief
class Axis:
    """Pour un point de la surface : l'axe de branche le plus proche (compté en rayons, pas en mètres)."""

    def __init__(self, *trees):
        a, b, ra, rb, ga, gb, la, lb = ([] for _ in range(8))
        for tree in trees:
            for i, p in enumerate(tree['parent']):
                if p < 0:
                    continue
                a.append(tree['pos'][p]), b.append(tree['pos'][i])
                ra.append(tree['radius'][p]), rb.append(tree['radius'][i])
                ga.append(tree['grow'][p]), gb.append(tree['grow'][i])
                la.append(tree['along'][p]), lb.append(tree['along'][i])
        self.a, self.b = np.array(a), np.array(b)
        self.pairs = [np.column_stack(pair) for pair in ((ra, rb), (ga, gb), (la, lb))]
        self.tree = cKDTree((self.a + self.b) / 2)

    def of(self, points):
        _, near = self.tree.query(points, k=24)
        a, b = self.a[near], self.b[near]
        ab = b - a
        t = np.clip(np.sum((points[:, None] - a) * ab, -1) / np.maximum(np.sum(ab * ab, -1), 1e-9), 0, 1)
        foot = a + ab * t[..., None]
        radius = self.pairs[0][near]
        radius = radius[..., 0] * (1 - t) + radius[..., 1] * t
        best = np.argmin(np.linalg.norm(points[:, None] - foot, axis=-1) / np.maximum(radius, 0.02), axis=1)
        row = np.arange(len(points))
        s = t[row, best]
        mix = [pair[near[row, best]] for pair in self.pairs]
        return foot[row, best], *(m[:, 0] * (1 - s) + m[:, 1] * s for m in mix), unit(ab[row, best])


axis = Axis(*trees)


def relief(mesh):
    """Grosses côtes d'écorce dans le sens de la pousse : elles cassent la silhouette, le grain fin sera une texture."""
    p = positions(mesh)
    foot, radius, _, along, _ = axis.of(p)
    spread = p - foot
    normal = np.empty(len(p) * 3, np.float32)
    mesh.vertices.foreach_get('normal', normal)
    normal = normal.reshape(-1, 3)
    normal = np.column_stack([normal[:, 0], normal[:, 2], -normal[:, 1]])
    out = unit(spread)
    q = out * np.maximum(radius, 0.12)[:, None] * 9 + along[:, None] * [0.9, 0.5, 0.7]
    wave = np.sin(q[:, 0] + 1.7 * np.sin(q[:, 1] * 0.7)) + np.sin(q[:, 1] * 1.3 + 1.4 * np.sin(q[:, 2])) + np.sin(q[:, 2] * 1.1 + 1.9 * np.sin(q[:, 0] * 0.6))
    ridge = 1 - np.abs(wave) / 1.5
    knots = np.sin(along * 4.1 + 3 * out[:, 0]) * np.sin(along * 2.3 + 2 * out[:, 2] + 1)
    move(mesh, p + normal * (np.clip(radius, 0.05, 0.38) * (0.075 * ridge + 0.05 * knots))[:, None])


relief(skin.data)
apply(skin, 'DECIMATE', ratio=min(1, SKIN_TRIANGLES / triangles(skin.data)))
skin.data.validate()
twigs = to_blender('WT_Tree_Twigs', thin)
log(f'bois : {triangles(skin.data)} + {triangles(twigs.data)} triangles')


# ---------------------------------------------------------------- feuilles et ancrages
def leaf_points():
    """Un point par grappe : au bout et le long des derniers rameaux, tourné vers le dehors du nuage."""
    fine = np.flatnonzero((W['tips'] <= 4) & (W['pos'][:, 1] > BASE + LEAF_FLOOR))
    p = W['pos'][fine] + rng.normal(0, 0.05, (len(fine), 3))
    chosen, tree = [], None
    for k in rng.permutation(len(p)):
        if not chosen or np.min(np.sum((np.array(chosen_p) - p[k]) ** 2, 1)) > 0.29 ** 2:
            chosen.append(k)
            chosen_p = [*chosen_p, p[k]] if len(chosen) > 1 else [p[k]]
    p, node = p[chosen], fine[chosen]
    centre = PADS[:, :3] + [0, BASE, 0]
    pad = np.argmin(np.linalg.norm((p[:, None] - centre) / PADS[:, 3:], axis=-1), 1)
    offset = (p - centre[pad]) / PADS[pad, 3:]
    out = unit(offset + [0, 0.45, 0] + rng.normal(0, 0.2, p.shape))
    inside = np.clip(np.linalg.norm(offset, axis=1), 0, 1.2) / 1.2
    return p, out, W['grow'][node], inside, pad


leaves, leaf_out, leaf_grow, leaf_edge, leaf_pad = leaf_points()
log(f'{len(leaves)} grappes de feuilles')


def light_points():
    """Des braises posées sur les branches fines, en grappes inégales : certaines branches brillent, d'autres restent sombres."""
    swarm = SHEET == 'lucioles'
    fine = np.flatnonzero((W['radius'] < (0.42 if swarm else 0.17)) & (W['pos'][:, 1] > BASE + LEAF_FLOOR))
    p = W['pos'][fine]
    mood = np.sin(p[:, 0] * 0.9 + 1) * np.sin(p[:, 2] * 0.8 + 2) + 0.6 * np.sin(p[:, 1] * 1.1)
    weight = np.exp((1.5 if swarm else 1.3) * mood) * (np.where(W['radius'][fine] > 0.05, 6.0, 1.0) if swarm else 1)
    pick = rng.choice(len(fine), LIGHTS, replace=swarm, p=weight / weight.sum())
    # Un essaim : un tiers des points tient à la branche, les autres flottent autour, de plus en plus petits.
    loose = np.where(np.arange(LIGHTS) % 3 == 0, 0.10, 0.55)[:, None] if swarm else 0.13
    hang = rng.normal(0, 1, (LIGHTS, 3)) * loose - [0, 0.28 if swarm else 0.12, 0] + (W['radius'][fine[pick]][:, None] * [0, 0.5, 1.1] if swarm else 0)
    if swarm:
        return p[pick] + hang, W['grow'][fine[pick]], rng.random(LIGHTS) ** 3 * np.where(loose[:, 0] < 0.2, 1, 0.30)
    return p[pick] + hang, W['grow'][fine[pick]], rng.random(LIGHTS) ** 2


lights, light_grow, light_size = light_points()
light_tree = cKDTree(lights)


def warmth(p):
    """Ce que reçoit une surface des douze braises les plus proches."""
    distance, near = light_tree.query(p, k=12)
    return 1 - np.exp(-np.sum((0.35 + light_size[near]) * np.exp(-distance / 0.42), axis=1) * (0.42 if SHEET == 'lucioles' else 0.9))


def bvh_of(*objects):
    v, f, offset = [], [], 0
    for obj in objects:
        v += positions(obj.data).tolist()
        f += [[i + offset for i in poly.vertices] for poly in obj.data.polygons]
        offset += len(obj.data.vertices)
    return BVHTree.FromPolygons(v, f)


solid = bvh_of(skin)
fine_wood = bvh_of(twigs)
leaf_tree = cKDTree(leaves)
#: D'où le visiteur peut regarder (phase 7) : 24 caps, deux hauteurs, à 28 m.
EYES = [np.array([1.2 + np.cos(a) * 28, y, np.sin(a) * 28]) for a in np.arange(24) / 24 * 2 * np.pi for y in (3.0, 9.0)]
FRONT = np.array([1.2, 3.0, 40.0])
#: Ancrages tournés à la main (numéro, puis cap de la fleur). Au bord du nuage, la feuille regardait le bois : la caméra ne trouvait de place que de profil.
#: Le site range les fleurs selon la part de `out` tournée vers le visiteur (z) : la changer beaucoup ici en déplacerait d'autres (`plant`, flowers.ts).
TURNED = {'lucioles': {15: (-0.88, 0.36, -0.30), 25: (0.94, -0.15, 0.34)}}.get(SHEET, {})

#: Ancrages que `clear` laisse en place : la caméra y a déjà une vue libre, et le film des branches part de là (`film.test.ts`).
KEPT = {'glycine': {6}, 'bonsai': {19}}.get(SHEET, set())
#: Tirage de `clear` retenu parmi sept, sur le site : le moins de bois et de fleurs devant chaque fleur, film compris.
DRAW = {'cosmos': 2, 'canopee': 7, 'glycine': 7, 'bonsai': 4, 'lucioles': 1}[SHEET]


def sees(eye, point):
    """Rien entre l'œil et la fleur : ni bois, ni grappe à moins de 18 cm du rayon."""
    way = eye - point
    far = np.linalg.norm(way)
    way /= far
    if solid.ray_cast(Vector(point + way * 0.1), Vector(way), far)[0] is not None:
        return False
    samples = point + way * np.arange(0.35, 9, 0.2)[:, None]
    return leaf_tree.query(samples)[0].min() > 0.18


def sockets():
    """Au bord des nuages, espacées ; le côté du visiteur passe d'abord, puis le tour complet."""
    outer = np.flatnonzero(leaf_edge > 0.72)
    outer = outer[np.argsort(-leaf_edge[outer], kind='stable')]
    p = leaves[outer] + leaf_out[outer] * 0.62
    front = np.array([sees(FRONT, q) for q in p])
    views = np.array([sum(sees(eye, q) for eye in EYES) for q in p])
    log(f'{len(p)} places possibles, {int(front.sum())} visibles de face')
    chosen = []
    for gap in np.arange(4.0, 0.9, -0.1):
        for want_front in (True, False):
            for k in np.argsort(-(views + 12 * front), kind='stable'):
                quota = 19 if want_front else FLOWERS
                if len(chosen) >= quota or k in chosen or views[k] < 3 or front[k] != want_front:
                    continue
                if all(np.linalg.norm(p[k] - p[c]) > gap for c in chosen):
                    chosen.append(k)
        if len(chosen) >= FLOWERS:
            break
    assert len(chosen) == FLOWERS, f'{len(chosen)} ancrages seulement'
    # Numérotées de gauche à droite : les fleurs d'une même catégorie, qui se suivent, sont voisines dans l'arbre.
    chosen = sorted(chosen, key=lambda k: p[k][0])
    log(f'{FLOWERS} ancrages, {int(front[chosen].sum())} visibles de face, écart {gap:.1f} m')
    # Vers le dehors, et un peu vers le visiteur pour celles qu'il voit d'abord : une fleur se regarde de face.
    out = unit(leaf_out[outer][chosen] + np.where(front[chosen], 0.75, 0.0)[:, None] * [0, 0.1, 1])
    for number, way in TURNED.items():
        out[number - 1] = unit(np.array(way))
    # Le rang que `plant` (flowers.ts) donne à une fleur vient de sa place d'avant le dégagement : écarter une fleur n'en déplace aucune autre.
    place = np.column_stack([p[chosen], out[:, 2] + 0.1 * p[chosen][:, 2]])
    p, out = clear(p[chosen], out, front[chosen])
    part(p, out, front[chosen])
    return p, out, leaf_grow[outer][chosen], place


#: Une grande fleur choisie (1 m, `flowers.ts`) : rayon et hauteur de chaque rang de la corolle. `LIFT` : `lift` de `looks.ts`.
BOWL = [(0.0, 0.12, 1), (0.45, 0.30, 8), (0.80, 0.50, 8), (1.12, 0.62, 16)]
LIFT = 0.55 if SHEET == 'lucioles' else 0.0
#: Rayon de la fenêtre ouverte dans le feuillage devant une fleur ; une grappe de feuilles rondes s'étale davantage.
WINDOW = 1.3 if SHEET == 'lucioles' else 1.0
#: Grappes qu'on écarte au plus pour montrer une fleur du dos.
FEW = 14


def frame_of(out):
    """Les deux travers d'une direction."""
    side = unit(np.cross(out, [0.31, 0.2, 0.93]))
    return side, np.cross(out, side)


def harm(p, out, others, front):
    """Ce qui gêne une fleur ouverte, de 0 à 1 chacun : le bois qui la traverse, le bois devant elle, les feuilles devant elle, une autre fleur."""
    side, across = frame_of(out)
    heart = p + out * LIFT
    rings = [heart + out * high + far * (np.cos(a)[:, None] * side + np.sin(a)[:, None] * across)
             for far, high, count in BOWL for a in [np.arange(count) / count * 2 * np.pi]]

    def crossed(a, b):
        way = b - a
        far = np.linalg.norm(way)
        ray = Vector(a), Vector(way / far), far
        return 1 if solid.ray_cast(*ray)[0] is not None else 0.4 if fine_wood.ray_cast(*ray)[0] is not None else 0

    rim = rings[-1]
    spans = [(rings[0][0], q) for q in rings[1]] + list(zip(rings[1], rings[2])) + list(zip(rings[2], rim[::2])) + list(zip(rim, np.roll(rim, -1, 0)))
    bowl = np.vstack(rings)
    close = sum(solid.find_nearest(Vector(q), 0.16)[0] is not None for q in bowl) / len(bowl)
    through = sum(crossed(a, b) for a, b in spans) / len(spans) + 0.5 * close
    # La caméra choisit sa place jusqu'à une trentaine de degrés de biais (`viewOf`, camera.ts) : tout ce cône doit être libre.
    ways = [out] + [unit(out + 0.55 * (np.cos(a) * side + np.sin(a) * across)) for a in np.arange(6) / 6 * 2 * np.pi]
    before = sum(solid.ray_cast(Vector(q + w * 0.03), Vector(w), 8.0)[0] is not None for w in ways for q in bowl[::2]) / (len(ways) * len(bowl[::2]))
    # Vue d'ensemble : une fleur que le visiteur voit d'abord ne se cache pas sous les feuilles.
    to = unit(FRONT - heart) if front else out
    gap = leaves[None] - bowl[:17, None]
    ahead = gap @ to
    veiled = np.any((ahead > 0.35) & (np.linalg.norm(gap - ahead[..., None] * to, axis=-1) < 0.6), 1).mean()
    gap = others - heart
    crowd = np.clip(2.6 - np.linalg.norm(gap, axis=1), 0, None).sum()
    for w in ways:
        ahead = gap @ w
        aside = np.linalg.norm(gap - ahead[:, None] * w, axis=1)
        crowd += np.clip(2.2 - aside, 0, None)[(ahead > 0.3) & (ahead < 8)].sum() * 1.4 / len(ways)
    return through, before, veiled, crowd


def clear(p, out, front):
    """Écarte du bois et des autres fleurs celles qui en sont gênées, et elles seules : au plus 1,3 m et 35 degrés."""
    draw = np.random.Generator(np.random.PCG64(SEED + DRAW))
    p, out = p.copy(), out.copy()
    first, faced = p.copy(), out.copy()
    moved = set()
    for _ in range(2):
        for k in range(len(p)):
            others = np.delete(p + out * LIFT, k, 0)

            def cost(q, w):
                through, before, veiled, crowd = harm(q, w, others, front[k])
                float_ = max(0, leaf_tree.query(q)[0] - 1.15)
                return (6 * through + 4 * before + (1.6 if front[k] else 0.3) * veiled + 0.5 * crowd + 3 * float_
                        + 0.22 * np.linalg.norm(q - first[k]) + 0.5 * np.arccos(np.clip(w @ faced[k], -1, 1)))

            through, before, _, crowd = harm(p[k], out[k], others, front[k])
            if k + 1 in KEPT or (through < 0.03 and before < 0.08 and crowd < 0.3):  # des feuilles seules : `part` les écarte
                continue
            best, least = (p[k], out[k]), cost(p[k], out[k])
            for turn in range(380):
                wide = 1.0 if turn < 250 else 0.25
                base = (first[k], faced[k]) if turn < 250 else best
                q = base[0] + unit(draw.normal(size=3)) * 1.3 * wide * draw.random() ** 0.5
                w = unit(base[1] + unit(draw.normal(size=3)) * 0.6 * wide * draw.random())
                if np.linalg.norm(q - first[k]) > 1.3 or w @ faced[k] < 0.82:
                    continue
                now = cost(q, w)
                if now < least:
                    best, least = (q, w), now
            p[k], out[k] = best
            moved.add(k)
    log(f'{len(moved)} fleurs dégagées : ' + ', '.join(f'{k + 1} ({np.linalg.norm(p[k] - first[k]):.1f} m, {np.degrees(np.arccos(np.clip(out[k] @ faced[k], -1, 1))):.0f}°)' for k in sorted(moved)))
    return p, out

def part(p, out, front):
    """
    Les grappes restées devant une fleur glissent sur les côtés : une fenêtre s'ouvre vers le visiteur, et vers le dehors pour celles du dos.
    Une fleur du dos que peu de feuilles séparent du visiteur a les deux.
    """
    total = 0
    for heart, way, seen in zip(p + out * (LIFT + 0.3), out, front):
        to = unit(FRONT - heart)
        for w in [to] if seen else [way, to]:
            gap = leaves - heart
            ahead = gap @ w
            aside = gap - ahead[:, None] * w
            far = np.linalg.norm(aside, axis=1)
            k = np.flatnonzero((ahead > 0) & (ahead < 5) & (far < WINDOW))
            if w is to and not seen and (len(k) > FEW or solid.ray_cast(Vector(heart), Vector(w), 30.0)[0] is not None):
                continue
            leaves[k] += aside[k] / np.maximum(far[k], 1e-3)[:, None] * (WINDOW * (1 + 0.25 * far[k] / WINDOW) - far[k])[:, None]
            total += len(k)
    log(f'{total} grappes écartées')


# ---------------------------------------------------------------- attributs et export
def occlusion(p, normal, blockers, rays=20):
    """Part de ciel visible, lancée de rayons sur le bois et le sol ; les feuilles, mobiles, n'y comptent pas."""
    way = unit(np.random.Generator(np.random.PCG64(7)).normal(size=(rays, 3)))
    out = np.empty(len(p))
    for i in range(len(p)):
        n = normal[i]
        start = Vector(p[i] + n * 0.02)
        seen = weight = 0.0
        for w in way:
            c = w.dot(n)
            d = w if c > 0 else -w
            c = abs(c)
            weight += c
            if blockers.ray_cast(start, Vector(d), 1.6)[0] is None and not (d[1] < 0 and p[i][1] + d[1] * 1.6 < BASE - 0.2 and p[i][1] < BASE + 1.4):
                seen += c
        out[i] = seen / max(weight, 1e-6)
    return out


def dress(obj, blockers=None):
    mesh = obj.data
    p = positions(mesh)
    foot, _, grow, along, flow = axis.of(p)
    normal = np.empty(len(p) * 3, np.float32)
    mesh.vertices.foreach_get('normal', normal)
    normal = np.nan_to_num(normal.reshape(-1, 3).astype(float))
    normal = np.column_stack([normal[:, 0], normal[:, 2], -normal[:, 1]])
    shade = occlusion(p, normal, blockers) if blockers else np.full(len(p), 0.8)
    spread = mesh.attributes.new('_SPREAD', 'FLOAT_VECTOR', 'POINT')
    spread.data.foreach_set('vector', (p - foot).astype(np.float32).ravel())
    mesh.attributes.new('_FLOW', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', flow.astype(np.float32).ravel())
    mesh.attributes.new('_GROW', 'FLOAT_COLOR', 'POINT').data.foreach_set(
        'color', np.column_stack([grow, along / ALONG_MAX, shade, warmth(p)]).astype(np.float32).ravel())
    mesh.shade_smooth()


dress(skin, solid)
dress(twigs)
log('attributs écrits')

def cloud(name, p, **attributes):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.column_stack([p[:, 0], -p[:, 2], p[:, 1]]).tolist(), [], [])
    for key, data in attributes.items():
        kind, field = ('FLOAT_COLOR', 'color') if data.shape[1] == 4 else ('FLOAT_VECTOR', 'vector')
        mesh.attributes.new(key, kind, 'POINT').data.foreach_set(field, data.astype(np.float32).ravel())
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, mesh))


anchors = sockets()  # avant les feuilles : il en écarte
cloud('WT_Tree_Leaves', leaves, _SPREAD=leaf_out, _GROW=np.column_stack([leaf_grow, leaf_edge, leaf_pad / len(PADS), warmth(leaves)]))
cloud('WT_Tree_Lights', lights, _GROW=np.column_stack([light_grow, light_size, rng.random(LIGHTS), np.zeros(LIGHTS)]))

for number, (p, out, grow, place) in enumerate(zip(*anchors), 1):
    empty = bpy.data.objects.new(f'WT_Tree_FlowerSocket_{number:02d}', None)
    empty.location = (p[0], -p[2], p[1])
    empty.rotation_mode = 'QUATERNION'
    empty.rotation_quaternion = Vector((out[0], -out[2], out[1])).to_track_quat('Z', 'Y')  # +Y de la fleur vers le dehors
    empty['grow'] = round(float(grow), 4)
    empty['place'] = [round(float(v), 4) for v in place]
    bpy.context.scene.collection.objects.link(empty)

probe = [(0.0, 0.0), (3.0, 2.0), (-6.5, 4.0), (9.0, -7.0), (-2.0, 15.0), (14.0, 9.0)]
bpy.context.scene['ground'] = [float(v) for x, z in probe for v in (x, z, ground_height(x, z))]
bpy.context.scene['height'] = float(max(leaves[:, 1])) - BASE
log(f"hauteur {max(leaves[:, 1]) - BASE:.1f} m, largeur {np.ptp(leaves[:, 0]):.1f} x {np.ptp(leaves[:, 2]):.1f} m")

OUT.parent.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT), export_format='GLB', export_yup=True, export_attributes=True, export_extras=True, export_materials='NONE',
    export_texcoords=False, export_animations=False, use_mesh_vertices=True, export_cameras=False, export_lights=False,
)
log(f'{OUT} : {OUT.stat().st_size / 1024:.0f} Ko avant compression')


# ---------------------------------------------------------------- aperçu gris, pour la silhouette
def preview(folder):
    folder.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    blob = bpy.data.meshes.new('blob')
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.36)
    bm.to_mesh(blob)
    bm.free()
    for p in leaves:
        obj = bpy.data.objects.new('b', blob)
        obj.location = (p[0], -p[2], p[1])
        scene.collection.objects.link(obj)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.render.resolution_x, scene.render.resolution_y = 720, 600
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.color = (0.55, 0.62, 0.75)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 2.5
    sun.data.use_shadow = False
    sun.rotation_euler = (0.9, 0.2, 0.6)
    scene.collection.objects.link(sun)
    camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    camera.data.lens = 50
    scene.collection.objects.link(camera)
    scene.camera = camera
    for name, eye, target in (('face', (1, -36, 5), (1, 0, 8)), ('profil', (36, 0, 5), (0, 0, 8)), ('pied', (2, -17, 5), (1, 0, 4.5))):
        camera.location = eye
        camera.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(folder / f'{name}.png')
        bpy.ops.render.render(write_still=True)


if '--preview' in sys.argv:
    preview(Path(sys.argv[sys.argv.index('--preview') + 1]).resolve())
