# Reprise

**30 décembre 2026.** Phases 0 à 10 et **12 (le son)** faites, phase 4 comprise : le critère des triangles est remplacé par le budget général (D80). **Phase 13** : en ligne sur https://port-folio-three-opal.vercel.app, contrôles automatiques compris. **Phase 11** : restent un iPhone et une machine récente. Tout ce qui se fait sans un autre appareil est fait. Les fleurs dégagées (D81) sont en ligne. **Qualité de départ, chargement et textes** (D82 à D84) sont sur la branche `claude/adoring-rubin-aib11f`, pas encore dans `main`. **Rien n'est fusionné dans `main` sans accord explicite** : tout envoi y met le site en ligne par Vercel.

## État

- **Le son** (`app/sound/`) est calculé dans le navigateur : aucun fichier, 3 Ko, chargés quand on le met (D56). `score.ts` dit ce qui s'entend à chaque instant du récit, `loops.ts` écrit les boucles, `synth.ts` les branche, `useSound.ts` le relie à la page. Le moteur envoie l'instant du récit depuis son worker (`onStory`).
- **Le film d'ouverture** : un seul plan, sans coupure : 75 s de récit, 108 s à l'écran, car il ralentit devant chaque fleur le temps de lire (`paceAt`, `caption.ts`, D66). `timeline.ts` dit quand, `director.ts` choisit le trajet une fois par arbre (environ 0,5 s de calcul étalé), `chase.ts` place l'œil, `views/trail.ts` fait les rayons, `FilmCaption.vue` la frise, `FlowerCaption.vue` la légende. Régler un temps : `JOIN`, `FACE`, `HEAD`, `CAPTION` ; puis `film.test.ts`, qui le mesure sur les cinq arbres. Le son en dépend (`score.ts`).
- **Deux langues.** Le français est la source (`portfolio.ts`, `ui.ts`), l'anglais sa traduction (`en.ts`), sous `/en`. `useWords()` donne les textes de la page, `useLiveWords()` ceux qui survivent à un changement de page. Une vraie route par langue, jamais d'`alias` (D49).
- **28 fleurs.** Un projet de client a été retiré faute d'accord ; son ancrage reste vide (D55).
- **Le CV et les images de partage sont produits à partir des textes** : `pnpm cv`, puis `pnpm build && pnpm partage`. Un test échoue s'ils sont périmés. « Hairun » (l'entreprise) et « SIRH HaiRun » (le projet) sont deux écritures voulues.
- **Publication** (`modules/publication.ts`, `vercel.json`) : politique de sécurité dans chaque page, plan du site, licences. L'adresse est dans `app/data/site.ts`.
- L'arbre a cinq versions (`?version=1..5`), « Lucioles » par défaut. **Le moteur tourne dans un worker** (D40), dans la page là où le navigateur ne sait pas faire (`?fil=page` force ce cas).
- **Les fleurs appellent** (D64, D65) : une couleur par catégorie sur les cinq arbres, un scintillement à tour de rôle, et le nom d'une fleur visible. Survoler écrit la légende du film (`FlowerNames.vue`) ; la fleur la plus proche répond à 46 px (`REACH`, `host.ts`).
- **La page ne défile jamais** (D70) : `.scroll` marque les cadres qui défilent. Peu de hauteur ou image debout : les catégories vont par deux, celle qu'on ouvre passe en tête et le texte monte (`--tree`) ; `?version=` et `?qualite=` partagent l'arbre et la qualité (D69).
- **L'arbre en plein écran** (D75) : `wide` (`WorldStage.vue`) efface la page (`html.grand`), `WideView.vue` pose la légende et `JourneyLine.vue` la frise, partagée avec le film ; `lively` y ajoute les lumières et le cristal, en CSS (D79). Le moteur l'apprend par `widen()`, et dit quand la caméra est arrivée (`reached`) : la légende n'attend que cela. Les gestes sur le décor sont dans `SceneReach.vue`.
- **L'écorce** (D76, `barkMaterial`, `views/tree.ts`) : posée à plat dans le repère du modèle, tournée dans le sens des fibres, lissé au chargement par `combGrain` (`bark.ts`). La version 5 garde ses veines (`TWIST_GLSL`), la 4 son bois mort, calé sur l'axe du tronc.
- **La plongée vers une fleur** (D62) : recul selon l'écran (`standBack`, D67) ; une fois arrivée, la caméra ne repart plus. `tests/unit/plunge.test.ts` la suit sur les cinq arbres. Les 28 fleurs se présentent de face sur les cinq arbres (D78).
- **Chaque fleur a son espace libre** (D81) : `build_tree.py` écarte du bois les ancrages gênés (`clear`) et les feuilles devant les fleurs (`part`) ; `place` garde chaque fleur sur sa branche. Le même test échoue si une branche repasse devant une fleur ouverte.
- **Le sol du début du récit** n'a plus de taches noires (D61) : ombre adoucie (`softAt`, `land.ts`), éteinte à mi-croissance, et grain de 6 cm au premier plan.

- **La qualité de départ** (D82, `tierForDevice`) : `high` pour une carte connue sur un bon ordinateur, `balanced` au doigt, `performance` pour une carte inconnue ou plus lente que celles mesurées.
- **Le chargement** (D83) : `early.ts` demande les fichiers avec le moteur ; `arriving` (`host.ts`) laisse le décor se compiler pendant que l'arbre arrive.

## Contrôles de D82 à D84, 30 décembre, sans carte graphique (rendu logiciel)

- `pnpm check` ; `pnpm look`, 32 vues, images regardées ; `pnpm visit` et `pnpm run access`, toutes les parties. Deux contrôles demandent ici plus d'attente que la leur, sur l'ancien site comme sur le nouveau : `access clavier` (1,6 s entre deux touches) et `visit large` (caméra d'une fleur à l'autre, 19 s).
- `pnpm mesure` : 497 000 triangles et 92 appels au pire, 195 Mo, première visite 1,69 Mo, texte à 0,44 s. Moteur 233,8 Ko sur 235, JavaScript initial 89,3 sur 90.
- Refaits : le CV, les 20 images de partage dont le texte a changé.
- **Pas fait** : la fluidité sur une vraie carte, `pnpm firefox` et `pnpm webkit` (absents d'ici), un vrai téléphone. L'iPhone passe de légère à équilibrée sans avoir été essayé.

## Téléphone d'abord

Règle permanente, `.claude/rules/mobile.md`. La mise en page dépend du **format** de l'écran, par la même condition dans le CSS et dans le moteur (`besideText`, `camera.ts`) ; `--sheet` et `--edge` (`main.css`) donnent la place de la fiche ; la feuille est portée par le défilement de son cadre (`.flower`), jamais par celui de la page.

## Outils

- Choix : `docs/decisions.md`, D14 à D84. Pièges de rendu : fin de `.claude/rules/moteur-3d.md`.
- `pnpm access` est une commande de pnpm : écrire **`pnpm run access`**.
- Tout se découpe en parties, deux à la fois sur ce portable : au-delà il chauffe et se bride. `pnpm run access` (`accueil`, `film`, `large`, `fiche`, `parcours`, `mesure`, `anglais`, `sans3d`, `versions`, `clavier`), `pnpm visit` (`parcours`, `qualite`, `versions`, `retard`, `langue`, `son`, `partage`, `survol`, `large`), `pnpm mesure` (`croissance`, `video`, `poids`, `veille`, `chargement`).
- Le Chromium de contrôle joue dans une sortie simulée : avec celle de la machine, l'horloge du son reste figée.
- Dans un script, `await __world.record(0)` avant toute capture. Téléphone par adb : fin de `.claude/skills/verify-scene/SKILL.md`.
- Artefacts : « The World Tree » (`pnpm artefact`, public ; pas encore refait depuis D62), et, privés, « The World Tree, premiers retours » (à jour, D81), « L'écorce de près, avant et après », « The World Tree, sol du récit » (essai du sol seul, sans le film), « Écoute du son » (`pnpm son`, `build/ecoute`).
- Refaire un arbre : `~/.venvs/bpy/bin/python scripts/blender/build_tree.py lucioles`, puis `node scripts/pack-tree.mjs build/lucioles.glb public/models/lucioles.glb`. `bpy` 5.x sous Python 3.13 redonne les fichiers à l'octet près ; la 4.5, non.

## Suite

1. **Qualité, chargement, textes** (D82 à D84) : l'auteur relit les textes, puis `pnpm firefox`, `pnpm webkit` et `?mesure` sur sa machine, avant la fusion.
2. **La page qui ne défile plus** (D70 à D73) : l'auteur la regarde sur son téléphone, en affichage normal et en « version pour ordinateur ». Et encore : fleurs au doigt, durée du film, son du film ralenti.
3. **Un vrai iPhone** (phases 2, 11, 13), qui commence désormais en « Équilibrée » : ouvrir le site avec `?mesure`, « Mesurer les trois qualités », copier le résultat. Regarder aussi si le moteur y est dans un worker, et si le son part au premier appui.
4. **Une machine récente** : la même mesure (phase 11, tâche 1).
5. **Un appareil neuf** : ouvrir le site public, puis envoyer un lien de fleur dans une messagerie (phase 13).
6. **Un vrai lecteur d'écran** (`docs/accessibilite.md`, phase 8) et l'essai des fleurs avec un vrai doigt (phase 5).

## En attente

- Les fleurs du dos de l'arbre demandent toujours de tourner autour, ou de passer par la liste.
- Vue d'ensemble : 13 fleurs sur 91 restent à plus de moitié sous les feuilles (32 avant), surtout en versions 2 et 3, au fond ou au sommet. Ouvertes, toutes sont dégagées.
- Une machine chaude ou chargée fausse tout : `pnpm mesure chargement` a donné 278 puis 865 ms de réaction sous une charge de 25, et 24 ms au calme. Regarder `uptime` avant de croire un échec.
- Une image fixe sans réglages sur le portable de travail = Chrome sans WebGL (forcé en Vulkan). La page le dit.
- Toute première visite : la carte compile les shaders, 11 à 17 s sur ce portable, puis 5 à 8 s.

## Prompt suivant
```text
/start

[Les textes, la qualité choisie d'office et le chargement (D82 à D84), sur mon écran et sur mon téléphone : ....] [Fusionne | corrige d'abord : ....]
[La page qui ne défile plus (D70 à D73), sur mon téléphone : ....]

Ensuite, on ferme les phases 2, 5, 8, 11 et 13 avec de vrais appareils. J'ai : [iPhone, modèle et version d'iOS], [machine récente, système et carte graphique], [appareil neuf], [lecteur d'écran : VoiceOver | TalkBack | NVDA].

1. iPhone, sur le site public avec `?mesure` : voici le résultat copié : [....]. Le son part au premier appui : [oui | non]. Ce qui cloche à l'œil : [....].
2. Machine récente, même mesure : [....].
3. Appareil neuf : le site s'ouvre [oui | non], l'aperçu d'un lien de fleur dans [messagerie] montre [....].
4. Fleurs au doigt : j'en ai raté [aucune | lesquelles].
5. Lecteur d'écran : ce qui n'était pas clair : [....].

Reporte les mesures dans les phases, corrige ce qui ne va pas, une chose à la fois, avec un chiffre avant et après. Mesure aussi le début du récit (`?recit=2`) sur le téléphone, ancien et nouveau sol à tour de rôle (D61).

Contrôles : pnpm check, look, visit, run access, firefox et webkit, images regardées, téléphone compris. Fais une branche, commit, push et demande de fusion. Attends mon accord avant de fusionner dans main. Termine par /handoff, avec le prompt suivant.
```
