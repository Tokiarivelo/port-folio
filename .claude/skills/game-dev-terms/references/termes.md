# Fiches, adaptées à The World Tree

Source : [`docs/game-dev-terms.md` de Melodiscape](https://github.com/Tokiarivelo/melodiscape/blob/claude/game-dev-terms/docs/game-dev-terms.md) (71 termes, inspiré du guide Canva de Mark Fulton). La numérotation d'origine est gardée. Écartés parce que sans objet ici : combat et saut (22 à 24, 26, 27, 29, 37 à 39), jeu et progression (45 à 50), casque (58, 59, 61, 62), musique (63 à 68), multijoueur (69 à 71).

Chaque fiche : définition. **Ici** : état dans le projet. > consigne.

## Matière

**1. Bruit procédural** : valeurs aléatoires lisses, superposées (fBm), qui cassent les surfaces unies.
**Ici** : fait, `wtFbm` et `wtNoise` (`air.ts`), `noise.ts` côté JavaScript.
> Varie l'écorce à trois tailles avec `wtFbm` (tache, plaque, grain), en couleur et en rugosité ; chaque taille s'efface avant de passer sous le pixel.

**2. Normales** : une texture qui courbe la lumière par pixel pour montrer fissures et creux sans triangles.
**Ici** : relief calculé (`wtSlope`) sur le sol ; cartes cuites prévues pour l'écorce (phase 4).
> Cuis la carte de normales de l'écorce depuis la version détaillée dans Blender, 1024 px, KTX2 UASTC. Vérifie-la en lumière rasante, à 6 m et à 25 m.

**3. Rugosité** : brillance par pixel. Bas = lustré, haut = mat.
**Ici** : valeurs vraies dans `.claude/rules/rendu.md`.
> Donne à la racine immergée une rugosité de 0,35 sous la ligne d'eau et 0,9 au-dessus, avec une transition irrégulière de 15 cm.

**4. Occlusion ambiante** : ombre douce là où la lumière du ciel n'entre pas (creux, contacts).
**Ici** : pied des rochers assombri ; à cuire pour l'arbre. Pas de GTAO.
> Cuis l'occlusion de l'arbre dans Blender dans le canal rouge de la texture ORM, et assombris le sol au pied du tronc sur 1,5 m.

**13. Matériaux PBR** : couleur, rugosité, métal, normales ; justes sous n'importe quelle lumière.
> Liste les matériaux de l'arbre qui n'ont pas de rugosité ou de normales, et ramène-les à deux matériaux partagés.

**15. Triplanaire** : texture projetée sur trois axes et fondue, sans étirement dans les pentes.
**Ici** : utile pour le tronc et les ruines, qui n'ont pas de bon dépliage.
> Applique l'écorce en triplanaire sur le tronc, orientée selon la direction de croissance, avec un fondu bruité entre axes.

**17. Décalques** : images plaquées sur une surface (mousse, fissure, gravure).
> Ajoute des plaques de mousse en décalques sur les faces nord du tronc, positions à graine, 30 au plus, un seul appel de dessin.

## Lumière

**5. Ombres douces** : une carte d'ombre aux bords flous qui pose les objets au sol.
**Ici** : pas encore d'ombre de lune (phase 4).
> Cadre la caméra d'ombre au plus près de l'arbre, `PCFShadowMap`, 1024 px, biais réglé sans acné ni décollement. Redessine-la seulement pendant la croissance. Absente en `performance`.

**6. Translucidité (SSS)** : la lumière qui traverse feuille ou pétale.
**Ici** : contre-jour simulé sur l'herbe ; à reprendre pour feuilles et pétales.
> Quand la lune est derrière une feuille, ajoute une teinte verte chaude selon sa finesse et la direction du regard. Pas de `transmission`.

**9. Bord de lumière (Fresnel)** : liseré clair là où la surface se détourne.
**Ici** : sur la graine.
> Ajoute au tronc un liseré bleu de lune du côté droit, à 0,3, qui le détache des collines. La face avant ne change pas.

**11. Halo émissif (bloom)** : ce qui brille déborde.
**Ici** : bloom en `high` (seuil 1), plan additif partout.
> Mets le cœur des fleurs à 2,5 en lumière linéaire pour que seul lui dépasse le seuil ; ajoute le halo additif pour les autres paliers.

**12. Courbe de film** : passage des hautes lumières à l'écran.
**Ici** : PBR Neutral, une fois.
> Montre la même image en Neutral et en AgX, exposition ajustée pour que la lune ait la même valeur, et dis laquelle garde le mieux le bleu et l'or.

**14. Environnement HDR** : image à 360° qui éclaire et se reflète.
**Ici** : c'est notre ciel précalculé. Pas de HDRI externe, la lune ne serait pas au même endroit.

**18. Rayons divins** : faisceaux visibles à travers la couronne.
> Ajoute cinq cônes additifs qui descendent de la lune à travers les trous de la couronne, estompés selon l'angle de vue. Aucun en `performance`.

**19. Étalonnage (LUT)** : une transformation de couleur sur l'image entière.
**Ici** : d'abord la palette ; LUT en phase 10, `high` seulement.
> Propose trois étalonnages (froid, or, onirique) sur la même image. Les couleurs de catégorie doivent rester distinctes.

## Décor

**7. Reflet planaire** : la scène redessinée en miroir.
**Ici** : fait, `high` et `balanced`, sans herbe ni brume (`NOT_MIRRORED`).
> Ajoute l'arbre au reflet avec son niveau de détail le plus simple, et mesure le coût.

**8. Caustiques** : filet de lumière mouvant sous l'eau.
> Projette deux couches de caustiques à vitesses différentes sur les pierres et racines à moins de 60 cm sous l'eau, estompées avec la profondeur.

**10. Brouillard de hauteur** : plus dense en bas.
**Ici** : au pied des collines et en nappes ; pas de volume.
> Épaissis la brume sur les 2 premiers mètres au-dessus du lac, derrière l'île seulement, avec la couleur de `wtHorizon`.

**16. Particules GPU** : déplacées dans le shader.
**Ici** : lucioles.
> Ajoute le pollen de l'ouverture des fleurs : 400 points nés aux ancrages, position en fonction de `t`, disparus en 3 s.

**21. Plans de profondeur** : couches qui glissent à des vitesses différentes.
**Ici** : trois rangs de collines, `HILLS`.
> Ajoute un avant-plan flou (roseaux) en bas à droite, hors de la zone de texte.

**40. Génération à graine** : même graine, même résultat.
**Ici** : obligatoire, `prng.ts`.

**42. Disque de Poisson** : points au hasard, jamais trop proches.
> Répartis les fleurs sauvages par disque de Poisson à graine : 0,4 m près de l'arbre, 1,2 m à la rive, aucune sur le chemin de lumière de la graine.

**34. Machine à états** : un seul état à la fois, transitions explicites.
> Écris les états du site (graine, croissance, exploration, fleur) et leurs transitions, chacune avec sa cause.

**36. Comportements de groupe** : suivre, éviter, s'aligner.
> Attire doucement les lucioles vers la fleur survolée, dans le shader, sans qu'elles se rejoignent.

## Mouvement, caméra, interaction

**25. Accélération** : façon d'atteindre et de quitter une vitesse.
> La rotation autour de l'arbre s'arrête en 400 ms après le relâchement, quelle que soit la fréquence d'écran.

**28. Écrasement et étirement** : déformation à volume constant.
> Écrase la noix de 12 % à l'impact pendant 90 ms, volume conservé, puis retour amorti.

**30. Zones généreuses** : cible plus grande que le dessin.
> Donne à chaque fleur une sphère de sélection de 1,6 fois sa taille et d'au moins 44 px à l'écran ; en cas de chevauchement, la plus proche du pointeur gagne.

**31. Avance et zone morte** : la caméra ignore les petits gestes et précède les grands.
> Ignore les déplacements du pointeur sous 2 % de l'écran.

**32. Bras à ressort** : la caméra se rapproche quand un obstacle passe devant.
> Si une branche passe entre la caméra et la fleur choisie, contourne par le côté libre plutôt que de la traverser.

**44. Prise en main** : apprendre en faisant.
> Après la croissance, une seule fleur respire plus fort que les autres jusqu'au premier clic. Aucun texte par-dessus le décor.

**51. Temps, pas images** : la vitesse ne dépend pas de la fréquence d'écran.
**Ici** : `update(time)`, et `sceneAt(t)` en phase 6.

## Fluidité

**53. Réserve d'objets** : réutiliser au lieu de créer. **Ici** : aucune allocation par image.

**54. Instances et lots** : un appel pour beaucoup de copies.
> Dessine toutes les fleurs d'une catégorie en un `InstancedMesh`, l'ouverture et l'éclat en attributs d'instance.

**55. Niveaux de détail** : modèle plus simple avec la distance.
> Deux niveaux de feuillage, choisis par palier et non par distance : la caméra reste toujours à portée de l'arbre.

**56. Compression** : KTX2 et Meshopt.
> Convertis l'arbre, et donne le poids téléchargé et la mémoire de texture avant et après.

**57. Partition de l'espace** : ne tester que les voisins. Inutile sous 100 cibles : 29 sphères se testent une par une.

**60. Budget d'image** : 16,7 ms à 60 Hz. Trouver d'abord si c'est le processeur, les sommets ou les pixels.
> Mesure la même vue à moitié résolution. Si le temps chute, le coût est dans les pixels : regarde d'abord le lac, la brume et les halos.
