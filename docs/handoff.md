# Reprise

**29 décembre 2026.** Phases 0 à 10 et **12 (le son)** faites. **Phase 13** : en ligne sur https://port-folio-three-opal.vercel.app, contrôles automatiques compris. **Phase 11** : restent un iPhone et une machine récente. Tout ce qui se fait sans un autre appareil est fait. **Le film d'ouverture** (phase 6, D58 à D60) et le sol sans taches (D61) sont dans `main`. **Rien n'est fusionné dans `main` sans accord explicite** : tout envoi y met le site en ligne par Vercel.

## État

- **Le son** (`app/sound/`) est calculé dans le navigateur : aucun fichier, 3 Ko, chargés quand on le met (D56). `score.ts` dit ce qui s'entend à chaque instant du récit, `loops.ts` écrit les boucles, `synth.ts` les branche, `useSound.ts` le relie à la page. Le moteur envoie l'instant du récit depuis son worker (`onStory`).
- **Le film d'ouverture** : un seul plan de 75 s, sans coupure. `timeline.ts` dit quand, `director.ts` choisit le trajet une fois par arbre (environ 0,5 s de calcul étalé), `chase.ts` place l'œil, `views/trail.ts` fait les rayons, `FilmCaption.vue` la légende. Régler un temps : `JOIN`, `FACE`, `HEAD`, `CAPTION` ; puis `film.test.ts`, qui le mesure sur les cinq arbres. Le son en dépend (`score.ts`).
- **Deux langues.** Le français est la source (`portfolio.ts`, `ui.ts`), l'anglais sa traduction (`en.ts`), sous `/en`. `useWords()` donne les textes de la page, `useLiveWords()` ceux qui survivent à un changement de page. Une vraie route par langue, jamais d'`alias` (D49).
- **28 fleurs.** Un projet de client a été retiré faute d'accord ; son ancrage reste vide (D55).
- **Le CV et les images de partage sont produits à partir des textes** : `pnpm cv`, puis `pnpm build && pnpm partage`. Un test échoue s'ils sont périmés. « Hairun » (l'entreprise) et « SIRH HaiRun » (le projet) sont deux écritures voulues.
- **Publication** (`modules/publication.ts`, `vercel.json`) : politique de sécurité dans chaque page, plan du site, licences. L'adresse est dans `app/data/site.ts`.
- **Le moteur tourne dans un worker** (D40), dans la page là où le navigateur ne sait pas faire (`?fil=page` force ce cas).
- L'arbre existe en cinq versions (`?version=1..5`), « Lucioles » par défaut.
- **La plongée vers une fleur** (D62) : une fois arrivée, la caméra ne repart plus. `tests/unit/plunge.test.ts` la suit sur les cinq arbres. « Izi-R » et « Safe Driving », version 5, se voient de face (D63).
- **Le sol du début du récit** n'a plus de taches noires (D61) : ombre adoucie (`softAt`, `land.ts`), éteinte à mi-croissance, et grain de 6 cm au premier plan.

## Contrôles du 29 décembre

- **Les plongées (D62, D63)**, en rendu logiciel : `pnpm check`, `pnpm look` (25 vues, et `--fleurs` en versions 4 et 5, 28 sur 28), `pnpm visit` (sauf `langue` et `son`), `pnpm run access` (`fiche`, `parcours`, `versions`, `clavier`) passés. **Pas refait** : `pnpm firefox`, `pnpm webkit`, une vraie carte graphique, un vrai téléphone.
- **Le film, posé sur `main`** : `pnpm check` (tests, poids), `pnpm visit` et `pnpm run access` en entier, `pnpm son`, 140 fleurs sur 140 au clic dans les cinq versions ; `pnpm mesure croissance` : 497 000 triangles et 92 appels au pire ; 195 Mo de mémoire vidéo. Moteur 231 Ko sur 235. **Pas refait** : `pnpm firefox`, `pnpm webkit`, un vrai téléphone, l'oreille.
- **Le sol et le film ensemble**, sur une vraie carte : `pnpm check`, `pnpm look`, `pnpm visit`, `pnpm firefox`, `pnpm webkit` passés. Une boule blanche en `high`, venue des nouveaux pétales, a été corrigée (`flowers.ts`). JavaScript initial 89,1 Ko sur 90.
- Les lignes suivantes datent d'avant le film.
- Types, lint, 159 tests, génération, poids : passés. GitHub refait `pnpm check` à chaque demande de fusion (40 s).
- `pnpm visit` (dont `son`, 13 points), `pnpm run access`, `pnpm look` (25 vues, regardées), `pnpm firefox`, `pnpm webkit` : passés.
- JavaScript initial 88,6 Ko sur 90 ; moteur 227,1 sur 230 ; son 3 sur 8. **Il ne reste presque rien** au premier : une icône de plus sur l'accueil coûte environ 0,2 Ko.
- Android (TCL T702W, 36 °C) : son 148 ms après le doigt, 52 images/s avec comme sans, silence à l'écran d'accueil. En `balanced`, le gouverneur était descendu à ×0,75.
- Non refaits, le rendu n'ayant pas changé : Lighthouse, `pnpm mesure`, l'artefact du décor.

## Téléphone d'abord

Règle permanente, `.claude/rules/mobile.md`. La mise en page dépend du **format** de l'écran, par la même condition dans le CSS et dans le moteur (`besideText`, `camera.ts`) ; `--sheet` et `--edge` (`main.css`) donnent la place de la fiche ; la feuille est portée par le défilement de la page.

## Outils

- `pnpm access` est une commande de pnpm : écrire **`pnpm run access`**.
- Tout se découpe en parties, deux à la fois sur ce portable : au-delà il chauffe et se bride. `pnpm run access` (`accueil`, `film`, `fiche`, `parcours`, `mesure`, `anglais`, `sans3d`, `versions`, `clavier`), `pnpm visit` (`parcours`, `qualite`, `versions`, `retard`, `langue`, `son`), `pnpm mesure` (`croissance`, `video`, `poids`, `veille`, `chargement`).
- Le Chromium de contrôle joue dans une sortie simulée : avec celle de la machine, l'horloge du son reste figée.
- Dans un script, `await __world.record(0)` avant toute capture. Téléphone par adb : fin de `.claude/skills/verify-scene/SKILL.md`.
- Artefacts : « The World Tree » (`pnpm artefact`, public ; pas encore refait avec D62 et D63), et, privés, « The World Tree, essai des plongées », « The World Tree, sol du récit » (essai du sol seul, sans le film), « Écoute du son » (`pnpm son`, `build/ecoute`).
- Refaire un arbre : `~/.venvs/bpy/bin/python scripts/blender/build_tree.py lucioles`, puis `node scripts/pack-tree.mjs build/lucioles.glb public/models/lucioles.glb`.

## Choix à connaître

`docs/decisions.md`, D14 à D63. Pièges de rendu : fin de `.claude/rules/moteur-3d.md`.

## Suite

1. **Le film** : fusionné et en ligne ; le regarder et l'écouter sur un vrai téléphone, sol du début compris.
2. **Un vrai iPhone** (phases 2, 11, 13) : ouvrir le site avec `?mesure`, « Mesurer les trois qualités », copier le résultat. Regarder aussi si le moteur y est dans un worker, et si le son part au premier appui.
3. **Une machine récente** : la même mesure (phase 11, tâche 1).
4. **Un appareil neuf** : ouvrir le site public, puis envoyer un lien de fleur dans une messagerie (phase 13).
5. **Un vrai lecteur d'écran** (`docs/accessibilite.md`, phase 8) et l'essai des fleurs avec un vrai doigt (phase 5).

## En attente

- D'autres fleurs se voient encore de biais ou près du bois : « TikLivePro » et « Architecture » en version 4, « Architecture » et la maîtrise de physique en version 5. Même remède (`TURNED`, `build_tree.py`), en vérifiant que `plant` ne déplace rien.
- Fluidité de Firefox et de WebKit : ils n'ont tourné qu'en rendu logiciel.
- Une image fixe sans réglages sur le portable de travail = Chrome sans WebGL (forcé en Vulkan). La page le dit.
- Toute première visite : la carte compile les shaders, 11 à 17 s sur ce portable, puis 5 à 8 s.
- Le coût du nouveau sol n'est pas mesuré sur téléphone. Ici, aucun écart, mais la carte bute sur la cadence de l'écran.
- Un serveur de développement ouvert avant une fusion peut répondre 500 : le relancer.

## Prompt suivant
```text
/start

On ferme les phases 2, 5, 8, 11 et 13 avec de vrais appareils. J'ai : [iPhone, modèle et version d'iOS], [machine récente, système et carte graphique], [appareil neuf], [lecteur d'écran : VoiceOver | TalkBack | NVDA].

1. iPhone, sur le site public avec `?mesure` : voici le résultat copié : [....]. Le son part au premier appui : [oui | non]. Ce qui cloche à l'œil : [....].
2. Machine récente, même mesure : [....].
3. Appareil neuf : le site s'ouvre [oui | non], l'aperçu d'un lien de fleur dans [messagerie] montre [....].
4. Fleurs au doigt : j'en ai raté [aucune | lesquelles].
5. Lecteur d'écran : ce qui n'était pas clair : [....].

Reporte les mesures dans les phases, corrige ce qui ne va pas, une chose à la fois, avec un chiffre avant et après. Mesure aussi le début du récit (`?recit=2`) sur le téléphone, ancien et nouveau sol à tour de rôle (D61).

Contrôles : pnpm check, look, visit, run access, firefox et webkit, images regardées, téléphone compris. Fais une branche, commit, push et demande de fusion. Attends mon accord avant de fusionner dans main. Termine par /handoff, avec le prompt suivant.
```
