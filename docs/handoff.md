# Reprise

**29 décembre 2026.** Phases 0 à 10 faites. **Phase 11** : il ne reste qu'un iPhone et une machine récente à mesurer. **Phase 13 (publication)** : **en ligne** depuis le 29 décembre (demande de fusion 9), sur https://port-folio-three-opal.vercel.app. Restent les contrôles automatiques, Safari et un iPhone. **Rien n'est fusionné dans `main` sans accord explicite** : tout envoi y met le site en ligne par Vercel. La phase 12 (le son) peut commencer.

## État

- **Deux langues.** Le français est la source (`portfolio.ts`, `ui.ts`), l'anglais sa traduction (`en.ts`), sous `/en` avec les mêmes identifiants. `useWords()` donne les textes de la page, `useLiveWords()` ceux qui survivent à un changement de page. Une vraie route par langue, jamais d'`alias` (D49).
- **28 fleurs.** Un projet de client a été retiré faute d'accord ; son ancrage reste vide (D55).
- **Le CV et les images de partage sont produits à partir des textes** : `pnpm cv`, `pnpm partage`. Un test échoue s'ils sont périmés.
- **Icônes** Lucide, logos par `simple-icons` (`LinkIcon.vue`). Une icône seule porte `aria-label` et la classe `tip` : infobulle au survol et au clavier, nom écrit au doigt.
- **Publication** (`modules/publication.ts`) : politique de sécurité dans chaque page, plan du site, `robots.txt`, `licences.txt`. Les autres en-têtes sont dans `vercel.json`, et `scripts/serve.mjs` les rejoue en local. L'adresse du site est dans `app/data/site.ts`.
- **Le moteur tourne dans un worker** (D40), dans la page là où le navigateur ne sait pas faire (`?fil=page` force ce cas). Il ne touche pas au DOM : il reçoit un `Viewport`.
- L'arbre existe en cinq versions (`?version=1..5`). « Lucioles » reste celle par défaut, faute d'autre choix.

## Contrôles du 29 décembre

- `pnpm check` : passé, 149 tests. `pnpm run access`, `pnpm visit`, `pnpm firefox` : toutes les parties passées. `pnpm look` : 21 vues et 28 plongées, images regardées.
- JavaScript initial 87,9 Ko sur 90 ; moteur 226,7 sur 230. **Il ne reste presque rien** : une icône de plus sur l'accueil coûte environ 0,2 Ko.
- Suivi de dix minutes sur l'Android : 38 images/s, 43 °C au début comme à la fin (phase 11). Le téléphone était déjà chaud.
- `pnpm mesure poids chargement` : 1,68 Mo à la première visite, texte à 0,5 s, réaction en 35 ms au pire, décor vivant à 2,8 s en 4G lente.
- Non refaits depuis les textes anglais et les icônes : Lighthouse, `pnpm mesure croissance video veille` (le moteur n'a pas changé).

## Téléphone d'abord

Règle permanente, `.claude/rules/mobile.md`. À retenir :

- La mise en page dépend du **format** de l'écran, par la même condition dans le CSS et dans le moteur (`besideText`, `camera.ts`). Changer l'un oblige à changer l'autre.
- `--sheet` et `--edge` (`main.css`) donnent la place de la fiche ; `subjectShift` met la fleur au milieu du reste. Un test le vérifie.
- La feuille est portée par le défilement de la page. Ne pas y ajouter de geste en JavaScript.

## Outils

- `pnpm access` est devenu une commande de pnpm : écrire **`pnpm run access`**.
- Tout se découpe en parties, à lancer deux ou trois à la fois au plus, sinon le rendu logiciel sature : `pnpm run access` (`accueil`, `fiche`, `parcours`, `mesure`, `anglais`, `sans3d`, `versions`, `clavier`), `pnpm visit` (`parcours`, `qualite`, `versions`, `retard`, `langue`), `pnpm mesure` (`croissance`, `video`, `poids`, `veille`, `chargement`).
- `pnpm visit langue` retire volontairement `?qualite=…` de l'adresse : avec lui, un lien mort entre les langues passait inaperçu.
- Dans un script, `await __world.record(0)` avant toute capture : sinon on photographie l'image d'attente.
- Suivi sur téléphone : aucun autre onglet ne doit s'ouvrir pendant les dix minutes, sinon tout est à refaire.
- Artefact privé « The World Tree » : `pnpm artefact`, puis envoyer `build/artefact`. Il garde le moteur dans la page.
- Refaire un arbre : `~/.venvs/bpy/bin/python scripts/blender/build_tree.py lucioles`, puis `node scripts/pack-tree.mjs build/lucioles.glb public/models/lucioles.glb`.

## Choix à connaître

`docs/decisions.md`, D14 à D55. Pièges de rendu : fin de `.claude/rules/moteur-3d.md`.

## Suite

1. Sur le site public : l'aperçu d'un lien partagé dans une messagerie, et une visite depuis un appareil jamais utilisé pour le développement (critère de la phase 13). Adresses, en-têtes, CV, décor et passage en anglais y sont déjà vérifiés, dans Chromium.
2. Contrôles automatiques sur GitHub (`pnpm check` à chaque demande de fusion), phase 13, tâche 6.
3. Phase 12 : le son prend place dans `SceneSettings.vue`, à côté du mouvement.

## En attente

- « Hairun » (l'entreprise) et « SIRH HaiRun » (le projet) : les deux écritures sont voulues. Tout texte modifié demande `pnpm cv`, puis `pnpm build && pnpm partage`.
- **Safari et un iPhone** : jamais essayés. À regarder d'abord : le worker (17 et plus), et le retour dans la page avant.
- Firefox n'a tourné qu'en rendu logiciel : tout marche, la fluidité n'est pas mesurée.
- Un passage avec un vrai lecteur d'écran (`docs/accessibilite.md`).
- Une image fixe sans réglages sur le portable de travail = Chrome sans WebGL (forcé en Vulkan). La page le dit : « Décor animé indisponible dans ce navigateur ».
- Toute première visite : la carte compile les shaders, 11 à 17 s sur ce portable, puis 5 à 8 s.
- Vers 2 s du récit, le sol tout près de la caméra montre des taches très sombres. Le texte les couvre sur téléphone.

## Prompt suivant
```text
/start

On ferme ce qui reste de la phase 13 côté dépôt, puis on fait la phase 12 (le son).

1. Phase 13, tâche 6 : lance `pnpm check` sur GitHub à chaque demande de fusion. Aucun secret, aucun déploiement depuis ce contrôle.
2. Phase 12, dans l'ordre :
   - ambiance (eau, vent, insectes) en boucle sans couture ;
   - sons de la croissance calés sur `sceneAt(t)`, justes après un saut, une pause ou « Passer » ;
   - un tintement discret par catégorie de fleur ;
   - réglage dans l'engrenage, à côté du mouvement : icône, nom au survol, volume retenu, français et anglais ;
   - silence par défaut, démarrage après un geste, coupure quand l'onglet est caché.

Contraintes : rien n'est téléchargé tant que le son est coupé, moins de 1 Mo en tout. Le code du son va dans un morceau à part : il reste 2 Ko au JavaScript initial et 3 Ko au moteur. Le moteur tourne dans un worker, le son se joue dans la page.

Mes choix : sons calculés par script, tintements oui.

Fais-moi écouter l'ambiance et les tintements dans une page privée avant de les brancher. Vérifie avec pnpm check, look, visit, run access et firefox, regarde les images, téléphone compris, et essaie le son sur mon Android branché en adb. Fais une branche, commit, push et demande de fusion. Attends mon accord avant de fusionner dans main. Termine par /handoff, avec le prompt suivant.
```
