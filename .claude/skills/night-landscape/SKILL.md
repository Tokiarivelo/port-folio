---
name: night-landscape
description: Travailler le paysage nocturne de The World Tree (ciel, lune, nuages, lac, collines, île, herbe, brume, ruines, caustiques) en gardant une seule lumière cohérente. À utiliser pour ajouter ou corriger un élément du décor autour de l'arbre, ou l'ambiance générale.
---

# Paysage de nuit

## Une seule source de vérité

`air.ts` fixe la direction de la lune, sa couleur et le ciel. `bakeSky` en fait une cubemap. Fond, reflets et ambiance (PMREM) la lisent ; `wtHorizon` donne le même bas de ciel aux collines et à l'eau lointaine. Changer l'heure ou l'ambiance se fait **là**, jamais dans une vue.

## Composition

- Le sujet au tiers droit sur grand écran, en haut sur téléphone (`setViewOffset` dans `host.ts`). La gauche reste sombre et calme : le texte s'y lit.
- Trois profondeurs : île (nette, contrastée), collines (de plus en plus proches du ciel), nuages. Une crête doit toujours se détacher de la suivante.
- Le chaud est rare et désigne le sujet. S'il y en a partout, il ne désigne plus rien.
- La lune est derrière la future couronne : elle la découpe et trace son chemin sur l'eau.

## Élément par élément

- **Eau** : Fresnel, vagues qui disparaissent avec la distance, reflet planaire réservé à ce qui compte (`NOT_MIRRORED` exclut herbe, brume, lucioles), chemin de lune en éclats allongés vers l'horizon.
- **Rive** : terre assombrie et lissée par l'eau, sans relief marqué, sinon la lune y dessine des stries.
- **Herbe** : touffes et vides, jamais un gazon. Plus haute au centre des touffes. Vent faible.
- **Collines** : une lisière irrégulière, le pied dissous dans la brume, la crête nette.
- **Brume** : basse, lente, jamais devant le texte ni devant une fleur.
- **Ruines** (`views/ruins.ts`, place par version dans `looks.ts`) : une arche et quelques fûts à demi enfouis, mousse sur le dessus. Elles racontent l'âge du lieu, sans rivaliser avec l'arbre.
- **Caustiques** (`shallows.ts`) : seulement sur les pierres et racines immergées près de la rive.

Vérifier avec le skill `verify-scene`.
