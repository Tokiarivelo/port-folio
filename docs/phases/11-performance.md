# Phase 11. Performance

**But** : fluide sur de vrais appareils, pas seulement ici. Règle : `.claude/rules/performance.md`.

1. [ ] Mesurer sur un Android de milieu de gamme, un iPhone, un portable à puce Intel et une machine récente ; tableau appareil, palier, images/s, mémoire · 60
   Un Android et un portable de 2015 sont mesurés (tableaux plus bas). **Restent l'iPhone et une machine récente**, seule tâche ouverte de la phase. Ouvrir le site avec `?mesure`, « Mesurer les trois qualités » (30 s environ), « Copier le résultat ».
2. [x] Trouver la limite (pixels, sommets, processeur) avant de corriger · 60
   Le même panneau la donne, palier par palier (`gauge.ts`). Sur Mali-G57, en `balanced`, groupe de dessin par groupe de dessin : les feuilles prenaient 60 ms sur 92, par leur éclairage au pixel sur une vingtaine de couches. Corrigé (D44) ; plus aucun groupe ne domine.
3. [x] Chargement dans l'ordre : texte, nuit, arbre, fleurs, reste ; la scène vit déjà pendant ce temps
   La graine tombe pendant le téléchargement, l'arbre se greffe ensuite. En 4G lente : texte à 0,3 s, décor vivant à 3,8 s (11,8 s avant), arbre à 10 s. `pnpm visit retard`.
4. [x] Décodeurs KTX2 et Meshopt servis par le site, chargés seulement s'il le faut · 56
   Meshopt est dans le morceau du moteur, chargé à la demande ; aucune texture KTX2 (D17), donc aucun décodeur. `pnpm mesure poids` : rien ne vient d'ailleurs.
5. [x] Moteur dans un worker avec `OffscreenCanvas` : essai mesuré, gardé seulement s'il libère vraiment la page
   Gardé (D40). Plus longue tâche de la page : 184 ms → 0 ; pire réaction : 137 ms → environ 20 ms.
6. [x] WebGPU : essai mesuré sur une vue, décision notée
   Écarté (D41).
7. [x] Dix minutes ouvertes : mémoire stable, téléphone pas plus chaud à la fin qu'au début
   Mémoire : 8,2 Mo de JavaScript, en palier dès la cinquième minute ; 41 Mo de vidéo et 36 objets du début à la fin (`pnpm mesure veille --minutes 10`). Chaleur, sur le TCL : batterie à 43 °C au début comme à la fin (tableau plus bas). Réserve : il était déjà chaud.

**Accepté quand**
- [ ] 60, 45 et 30 images/s tenues selon le palier (vrais appareils) : 30 dépassés en `performance` (57), 38 à 40 au lieu de 45 en `balanced` sur le TCL chaud (43 °C) et 49 à 52 à 36 °C, où le gouverneur était descendu à ×0,75, `high` tenu sur la GTX 960M (59)
- [x] Texte affiché en moins de 1,5 s et réaction en moins de 200 ms sur 4G simulée : 0,3 s et une vingtaine de ms (`pnpm mesure chargement`, 4G lente ; le frein du processeur, ×4, ne touche que la page, pas le worker)
- [x] Tout le décor sous 5 Mo téléchargés, sous 200 Mo de mémoire vidéo : 1,7 Mo ; 195 Mo au pire (écran dense, `high`), 71 Mo sur téléphone (`pnpm mesure poids video`)
- [x] Lighthouse mobile à 95 ou plus en performance et accessibilité : 99 et 100, deux passages de suite, sur le site produit servi en local

## Vrais appareils, avant et après D44 à D47

Mesurés le 29 décembre 2026, version 5, arbre adulte, ancienne et nouvelle version à tour de rôle, cadence moyenne.

| Appareil | Palier | Avant | Après |
|---|---|---|---|
| TCL T702W, Mali-G57 MC2, Chrome 159, 43 °C | `performance` | 23 images/s | 57 |
| | `balanced` | 11 | 37 |
| | `high` | 6 | 17 |
| Portable, GeForce GTX 960M, 1872 × 966 | `balanced` | 33 | 59 |
| | `high` | non mesuré | 59 |
| Même portable, puce Intel Iris Pro P5200 | `balanced` | 3 (gels de 1,1 s) | 6 (0,5 s) |
| | `high` | 4 (gels de 1,4 s) | 8 (0,4 s) |

- **Nouveau visiteur sur ce téléphone**, réglages automatiques : le décor reste en `balanced`, pleine finesse (450 × 778), 60 images/s pendant la pousse puis 40 à 42 devant l'arbre adulte. Avant : descente jusqu'à `performance` × 0,55 (198 × 343) à 22 images/s.
- `balanced` reste donc **un peu sous ses 45 images/s** sur ce téléphone chaud, arbre adulte.
- **Chiffres de la puce Intel pessimistes** : processeur à 94 °C, occupé par d'autres programmes, carte bridée à 450-700 MHz sur 1200.
- **Lumière**, film de l'écran du téléphone (0 à 255) : arbre adulte 42 → 50 ; creux du récit 26 → 45, sans plus aucun noir soudain.
- Console en `high` : 36 erreurs WebGL (« invalid mailbox », image incomplète) → 0, même essai.

## Chargement, 30 décembre 2026 (D83)

Rendu logiciel, réseau ralenti côté serveur, ancien et nouveau site à tour de rôle. L'image est la même au pixel près.

| Visite | Avant | Après |
|---|---|---|
| Lien direct vers une fiche, 1,6 Mbit/s, 150 ms | 15,2 à 15,4 s | 14,2 à 14,4 s |
| Retour à l'accueil, 9 Mbit/s, 150 ms | 7,5 s | 6,5 à 7,0 s |

Sur une vraie carte, à mesurer : la compilation y est plus rapide, la part du réseau plus grande.

## Dix minutes sur le téléphone

TCL T702W, Mali-G57 MC2, Chrome 159, 360 × 623 à densité 3, `?mesure` en `balanced`, version 5, arbre adulte, 29 décembre 2026, de 16 h 28 à 16 h 38. 450 × 778 pixels dessinés, 48 appels, 417 k triangles, 6 ms de calcul, moteur dans un worker.

| | Début | Fin |
|---|---|---|
| Batterie | 43 °C | 43 °C |
| Coque | 52,8 °C | 52,8 °C (entre 52,5 et 53,2) |
| Processeur | 61,3 °C | 61,7 °C |
| Images par seconde, moyenne de la minute | 38 | 38, à chacune des dix minutes |
| Objets du décor | 44 | 44 |

- **Ni ralentissement, ni objet oublié, ni chaleur ajoutée** en dix minutes. Au pire d'une minute : 20 à 30 images/s.
- **Ce que l'essai ne dit pas** : de combien le site chauffe un téléphone froid. Celui-ci était branché, chargé à 100 %, écran allumé depuis longtemps, et Android annonçait déjà un bridage thermique avant l'essai. À refaire débranché et froid pour le savoir.
- Un premier suivi a été interrompu par un autre site ouvert sur le téléphone ; il n'est pas compté.

## Vrais appareils, premier relevé

Android de milieu de gamme, Mali-G57 MC2, Chrome 159, 360 × 679 à densité 3, le 29 décembre 2026. Panneau d'avant : cadence médiane, arbre non noté.

| Palier | Images/s (au pire) | Calcul | Dessiné | Lecture |
|---|---|---|---|---|
| `high` | 9 (4) | 6,1 ms | 0,75 Mpx, 76 appels, 463 k triangles | loin des 60, limité par les pixels. Jamais choisi seul au doigt |
| `balanced` | 60 (9) | 22,0 ms | 0,75 Mpx, 82 appels, 490 k triangles | **à refaire** : 0,75 Mpx et 82 appels sont ceux de `high` ; `balanced` dessine 0,38 Mpx et 48 à 65 appels sur cet écran |
| `performance` | 60 (12) | 2,5 ms | 0,26 Mpx, 32 appels, 216 k triangles | médiane au-dessus des 30 ; moyenne à refaire |

Suivi sur neuf minutes : 12, 12, 10, 60, 60, 30, 15, 12, 60 images/s, pour 67, 73, 73, 43, 43, 53, 73, 63, 35 objets. Les minutes lentes ont autant d'objets que `high` : la qualité ou l'arbre a sans doute changé en route. **On ne peut rien en dire de la chaleur.**

Le panneau note depuis l'arbre, la qualité et son contenu, la taille dessinée, la moyenne (une médiane de 60 cachait des arrêts), et signale un réglage changé pendant la mesure.

## Mesuré ici, le 29 décembre 2026 (sans carte graphique)

| | Avant | Après |
|---|---|---|
| Triangles au pire instant de la croissance, `high` | 682 000 | 490 000 |
| Mémoire vidéo, écran dense en `high` | 592 Mo | 195 Mo |
| Mémoire vidéo, téléphone en `balanced` | 117 Mo | 71 Mo |
| Plus longue tâche de la page au chargement, processeur ×4 | 2 439 ms | 0 |
