---
name: start
description: Commencer une séance sur The World Tree. Lire docs/handoff.md, prendre la prochaine tâche de la phase en cours, annoncer le plan en quelques lignes. À utiliser au début d'une séance, après un changement de contexte, ou quand on demande « on continue », « la suite ? », « commence la phase N ».
---

# Commencer une séance

1. Lire `docs/handoff.md`, puis le fichier de la phase en cours dans `docs/phases/`. Rien d'autre à ce stade.
2. Prendre la première tâche non cochée dont les dépendances sont faites. Si elle attend une réponse (contenu, droits, déploiement), le dire et prendre la suivante.
3. Charger le skill nommé par la phase.
4. Répondre en cinq lignes au plus : tâche, fichiers touchés, critère d'acceptation, commande qui le prouve. Puis commencer.
5. Terminer par le skill `handoff`.

Le cahier des charges (`docs/cahier-des-charges.md`, 2 000 lignes) se consulte par section : `grep -n '^## ' docs/cahier-des-charges.md`. Il décrit Next.js ; `docs/decisions.md` dit ce qui l'a remplacé.
