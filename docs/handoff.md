# Reprise

**29 décembre 2026.** Phases 0 à 10 faites. **Phase 11 (performance) : tout ce qui se mesure sans appareil est fait.** Un téléphone et un portable sont mesurés, avant et après une passe d'optimisation et de lumière (D44 à D47 ; `docs/phases/11-performance.md`, restent les tâches 1 et 7). La phase 12 (le son) peut commencer sans attendre.

## État

- **Le moteur tourne dans un worker** (D40). La page parle au décor par `openWorld()` (`app/engine/remote.ts`) ; `world.worker.ts` lui répond. Là où le navigateur ne sait pas faire, le même moteur tourne dans la page ; `?fil=page` force ce cas. Le moteur ne touche plus au DOM : il reçoit un `Viewport`.
- **Le décor vit pendant le téléchargement** : la graine tombe, le récit s'arrête en douceur à 6,6 s si l'arbre manque, puis l'arbre se greffe (`graft`, `host.ts`). « Passer » ou ouvrir une fleur avant son arrivée mène au bon endroit.
- **Panneau `?mesure`** (`PerfGauge.vue`, `gauge.ts`) : arbre, qualité et ce qu'elle dessine, images/s en moyenne, ce qui les retient (calcul, pixels, sommets), suivi de dix minutes, résultat à copier. Les réglages se ferment pendant la mesure des trois qualités ; le suivi note tout changement. Rien n'est envoyé.
- L'arbre existe en cinq versions (`looks.ts`, `?version=1..5`). **Version 5, « Lucioles », par défaut.** 29 fleurs, une par entrée du portfolio.
- Croissance de 20 s, une seule plante du bourgeon à l'arbre ; tout est fonction du temps (`sceneAt`), ce qui servira à la vue cinématographique demandée pour plus tard.

## Contrôles du 29 décembre, après D44 à D47

- `pnpm check`, `pnpm run access`, `pnpm visit` : passés. `pnpm look` : 17 vues et 29 plongées de la version 5, images regardées ; `nuit.webp` et `aube.webp` refaites.
- Deux contrôles échouaient sur une machine rapide, avant comme après : « Décor animé » (`visit`) photographiait pendant le fondu de la toile, « réaction à un appui » (`mesure`) exigeait plus de cinq appuis lents. Corrigés.
- `pnpm mesure` : 490 000 triangles au pire de la croissance sur 500 000 ; 195 Mo de mémoire vidéo au pire sur 200 ; 1,7 Mo téléchargés ; texte à 0,6 s, pire réaction 30 à 70 ms sur une machine déjà chargée.
- Lighthouse mobile : 99 en performance, 100 ailleurs (avant cette passe, non refait).
- JavaScript initial 85,3 Ko sur 90 ; moteur 226,4 sur 230. **Il ne reste presque rien pour un nouvel objet**, ni en triangles, ni en mémoire, ni en code.

## Téléphone d'abord

Règle permanente, `.claude/rules/mobile.md`. À retenir :

- La mise en page dépend du **format** de l'écran, par la même condition dans le CSS et dans le moteur (`besideText`, `camera.ts`). Changer l'un oblige à changer l'autre.
- `--sheet` et `--edge` (`main.css`) donnent la place de la fiche ; `subjectShift` met la fleur au milieu du reste. Un test le vérifie.
- La feuille est portée par le défilement de la page. Ne pas y ajouter de geste en JavaScript.

## Outils

- Tout se découpe en parties, à lancer deux ou trois à la fois au plus, sinon le rendu logiciel sature : `pnpm run access` (`accueil`, `fiche`, `parcours`, `mesure`, `sans3d`, `versions`, `clavier`), `pnpm visit` (`parcours`, `qualite`, `versions`, `retard`), `pnpm mesure` (`croissance`, `video`, `poids`, `veille`, `chargement`).
- Dans un script, `await __world.record(0)` avant toute capture : sinon on photographie l'image d'attente. `inWorker()` (`browser.mjs`) agit dans le worker, où `addInitScript` n'entre pas.
- `pnpm look --recit --de 2 --a 8 --pas 0.5` : détail de la germination.
- Artefact privé « The World Tree » : `pnpm artefact`, puis envoyer `build/artefact`. Il garde le moteur dans la page.
- Refaire un arbre : `~/.venvs/bpy/bin/python scripts/blender/build_tree.py lucioles`, puis `node scripts/pack-tree.mjs build/lucioles.glb public/models/lucioles.glb`.

## Choix à connaître

`docs/decisions.md`, D14 à D47. Pièges de rendu : fin de `.claude/rules/moteur-3d.md`.

## Suite

1. Sur le même Android : `?mesure`, « Suivre 10 minutes » en `balanced`, sans toucher aux réglages (la chaleur n'est pas mesurée). Ensuite un iPhone. Résultats dans la phase 11.
   Pour gagner encore en `balanced` : les feuilles valent 9 ms, réparties entre sommets et pixels ; la part fixe (calcul, affichage) en vaut 11.
2. Phase 12 : le son prend place dans `SceneSettings.vue`, à côté du mouvement.

## En attente

- Appareils essayés : un Android (Mali-G57) et un portable (GTX 960M, Intel P5200), tous deux sous Chrome. Ni iPhone, ni Firefox, ni Safari.
- **Une image fixe sans réglages sur ce portable = Chrome sans WebGL.** Forcé en Vulkan (`--use-angle=vulkan`), il n'en ouvre aucun ; ses lanceurs sont repassés en OpenGL le 29 décembre (copies `.bak-vulkan`). La page le dit désormais : « Décor animé indisponible dans ce navigateur ».
- Toute première visite : la carte compile les shaders, 11 à 17 s sur ce portable (24 s avant D44), puis 5 à 8 s. À regarder d'abord dans Safari : le worker (17 et plus), et le retour dans la page avant.
- Un passage avec un vrai lecteur d'écran (`docs/accessibilite.md`).
- `references/interface/` et `references/environnement/` ne sont pas dans le dépôt : ni la fiche ni les ruines n'ont été comparées à ces modèles.
- Vers 2 s du récit, le sol tout près de la caméra montre des taches très sombres. Le texte les couvre sur téléphone.
- Choix de la version à garder par défaut, et relecture du contenu (`app/data/portfolio.ts`).
- **Tout envoi sur `main` met le site en ligne** par Vercel. La phase 11 y est (demande de fusion 5) ; le panneau de mesure détaillé est sur la branche `claude/dreamy-babbage-wfcl3v`.
