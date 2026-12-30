# Accessibilité : ce qui est mesuré

`pnpm run access` refait tout ce qui suit (huit parties indépendantes, voir l'en-tête de `scripts/access.mjs`). Dernier passage : 29 décembre 2026, décor en palier léger, rendu logiciel, Chromium.

## Écrans

Accueil, fiche, parcours, en français et en anglais, sur 320 × 568, 390 × 844, 768 × 1024, 667 × 375, 844 × 390, 1280 × 800, et 640 × 400 (ce que reçoit la page quand on zoome à 200 % un écran de 1280). Partout : pas de défilement horizontal, pas de texte coupé, cibles d'au moins 44 px au doigt. Liste ouverte et réglages ouverts compris.

## Contraste

Mesuré sur l'image finale : couleur du texte contre le 2 % le plus clair de ce qui est vraiment derrière lui, lucioles comprises. Seuil : 4,5.

| Page | Plus bas contraste relevé |
|---|---|
| Accueil, version 5, sept écrans | 8,0 |
| Accueil, versions 1 à 4, bureau | 6,5 |
| Fiche | 8,9 |
| Parcours | 8,4 |
| Panneau `?mesure` ouvert | 4,9 |

Non mesurés : l'étiquette au survol d'une fleur et les paliers `balanced` et `high`, dont le fond est le même à peu de chose près.

## Au clavier, pas à pas

| Touche | On arrive sur |
|---|---|
| Tab | Bouton « Réglages » |
| Entrée | Le volet s'ouvre |
| Tab | Qualité « Légère » (flèches pour changer) |
| Tab | Version « Lucioles » (flèches pour changer) |
| Tab | Case « Décor animé » |
| Échap | Le volet se ferme, retour sur « Réglages » |
| Tab | « Projets » |
| Entrée, Tab, Tab | La liste s'ouvre ; « Mitsinjo Grid », puis « Melodiscape » |
| Entrée | La fiche s'ouvre, le curseur est sur son titre, l'onglet prend son nom |
| Tab | « Ouvrir la démo » |
| Échap | Retour à l'accueil, liste rouverte, sur « Melodiscape » |

Le contour du curseur est visible à chaque arrêt.

## Icônes

Un bouton sans texte (réglages, pause, GitHub, GitLab) porte son nom dans `aria-label`. L'infobulle montre ce nom au survol de la souris et à l'arrivée du clavier ; elle est muette pour un lecteur d'écran, qui a déjà le nom. Au doigt, rien n'en dépend : le nom des deux dépôts s'écrit à côté du logo, et l'engrenage ouvre un volet titré « Réglages ».

## Lecteur d'écran

Contrôlé par l'arbre d'accessibilité du navigateur, c'est-à-dire ce qu'un lecteur reçoit : lien de retour, titre de niveau 1, résumé, image décrite, liste, rôle, période et outils en paires, liens, navigation « Fleurs voisines ». Le décor et la planche d'espèce sont muets ; la graine de chargement s'annonce comme une barre de progression.

**Reste à faire** : un vrai passage avec VoiceOver (iPhone) et NVDA ou TalkBack. Aucun lecteur ne tourne dans l'environnement de travail.
