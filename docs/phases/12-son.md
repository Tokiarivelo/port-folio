# Phase 12. Le son (facultative)

**But** : le lieu s'entend, si le visiteur le veut.

1. [x] Sources originales ou CC0, notées dans `docs/licences.md`
   Aucun enregistrement : tout est calculé par `app/sound/` dans le navigateur du visiteur (D56).
2. [x] Silence par défaut ; le son démarre après un geste
   Au retour d'un visiteur qui l'avait mis, il attend son premier geste (`useSound.ts`).
3. [x] Ambiance (eau, vent, insectes) en boucle sans couture
   Boucles écrites en rond (`loops.ts`), comparées fin et début par un test. Écoutée et acceptée par l'auteur sur la page privée « Écoute du son » (`pnpm son`).
4. [x] Sons de la croissance calés sur `sceneAt(t)`, corrects après un saut · 51
   `score.ts`, fonction de l'instant. Un saut, un retour ou une pause ne déclenchent rien : `tests/unit/sound.test.ts`.
5. [x] Un tintement par catégorie de fleur, discret
   Cinq notes d'un même accord ; elles servent aussi aux fleurs qui s'ouvrent pendant la croissance.
6. [x] Coupé quand l'onglet est caché ; volume retenu
   Réglage dans l'engrenage, et un bouton à côté de « Pause » pendant la croissance (D57). `pnpm visit son`, 13 points ; Firefox et l'Android aussi.

**Accepté quand**
- [x] Rien n'est téléchargé tant que le son est coupé (`pnpm visit son`)
- [x] Moins de 1 Mo au total : 3 Ko (`pnpm check:bundle`)

Sur le TCL T702W (Chrome 159, 36 °C) : 148 ms entre le doigt et le premier son, aucun blocage de plus de 50 ms, 52 images/s avec comme sans. Safari et un iPhone : pas essayés.
