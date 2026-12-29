# Phase 13. Publication

**But** : le site en ligne, juste et trouvable. Skill : `portfolio-content`.

1. [x] Relecture finale du contenu, lien par lien
   Fait par l'outil : les 20 liens répondent (29 décembre 2026), chaque texte est comparé au CV et aux dépôts. Points douteux tranchés avec l'auteur le même jour, sur la page privée « Relecture du portfolio » (artefact) : un texte corrigé, des dates ajoutées, le reste validé tel quel. Une question reste, sans bloquer : « Hairun » ou « HaiRun ».
2. [x] Accord explicite pour montrer les projets de clients
   Donné le 29 décembre 2026 pour Digidom, SIRH HaiRun, Catalogue e-Services, IzI-R, CheckzatApp et DocAssist AI. Un septième projet, sans accord, est retiré du site, du CV et des images.
3. [x] Données structurées `Person`, plan du site, image de partage par fleur
   `app/app.vue`, `modules/publication.ts` (60 adresses), `pnpm partage` (29 images par langue).
4. [x] Version anglaise : routes `/en/...`, mêmes identifiants
   Chaque texte traduit (test), l'anglais téléchargé à la demande, passage d'une langue à l'autre sans relancer le décor : `pnpm visit langue`.
5. [x] Licences de tous les fichiers de `public/` dans `docs/licences.md`
   Et `/licences.txt` sur le site, écrit à chaque génération.
6. [x] Dépôt Git, contrôles automatiques (`pnpm check`), choix de l'hébergeur statique et du domaine
   Dépôt GitHub, Vercel, adresse Vercel gardée (`app/data/site.ts`, une ligne à changer). `pnpm check` tourne à chaque demande de fusion (`.github/workflows/check.yml`), en lecture seule, sans secret ni déploiement : 40 s (demande 10).
7. [x] En-têtes : cache long pour `/_nuxt/`, politique de sécurité du contenu
   `vercel.json` et `modules/publication.ts` (D50), rejoués en local, et lus sur l'aperçu Vercel de la demande de fusion 9. Un script ajouté à la page est refusé : `pnpm visit langue`.
8. [ ] Essai dans Chrome, Firefox et Safari, sur ordinateur et téléphone
   Chrome sur ordinateur et Android, Firefox 162 sur ordinateur (`pnpm firefox` : récit, réglages, fiche, anglais, format téléphone, console vide). WebKit 27.2, le moteur de Safari, aux formats iPhone et bureau (`pnpm webkit`) : décor, son, volet, fiche, anglais, retour, console vide. Il n'a pas de WebGL dans un worker, le moteur y tournait donc dans la page. **Restent un vrai Safari et un vrai iPhone.** Firefox a été essayé sans fenêtre, en rendu logiciel : sa fluidité n'est pas mesurée.

Demandés en route, et faits : des icônes partout, l'engrenage et ses infobulles (D53) ; une section et un bouton pour télécharger le CV (D52).

**Accepté quand**
- [x] Définition de « terminé » du cahier (§ 20) cochée en entier : introduction, « Passer », exploration, fleurs, fiches, repli sans WebGL, génération, tests, licences et relecture sont prouvés par les commandes de `CLAUDE.md` et les fiches de phase ; les limites restantes sont dans `docs/handoff.md`, qui remplace `development-progress.md`
- [ ] Site public ouvert depuis un appareil jamais utilisé pour le développement. L'aperçu d'un lien est servi : titre, résumé et image, lus comme le ferait une messagerie
