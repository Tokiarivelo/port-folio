# Méthode de travail

- Langue : français pour les réponses, les textes, les commentaires et la documentation. Identifiants de code en anglais.
- **Une phase à la fois** (`docs/phases/`). Ne pas générer toute l'application d'un coup. Une phase finit quand ses critères sont vérifiés et cochés, preuve à l'appui.
- Début de séance : skill `start`. Fin de séance : skill `handoff`.
- **Fin d'une phase complète : toujours donner le prompt de la suite**, prêt à coller, dans la réponse et à la fin de `docs/handoff.md`. Il dit la phase et ses tâches dans l'ordre, les choix laissés à l'auteur entre crochets, les contrôles à passer, et ce qui demande son accord.
- Avant de dire « terminé » : `pnpm check`, puis `pnpm look` si le rendu a pu changer, et **regarder les images**, téléphone compris (`mobile.md`). Une interface modifiée passe aussi `pnpm run access`.
- Tests : logique pure dans `tests/unit` (Vitest, sans DOM, quelques secondes). Le rendu se vérifie avec `pnpm look`. Pas de test qui recopie le code.
- Dire ce qui n'a pas été vérifié (téléphone réel, autre navigateur).
- Toujours créer ou mettre à jour l'artefact quand le rendu change (`pnpm artefact`, dossier `build/artefact`) : c'est ainsi que le résultat se regarde.
- Une image donnée en modèle se **mesure** (teinte, saturation, valeur moyennes), elle ne se devine pas.
- Choix qui engage la suite : une ligne dans `docs/decisions.md`.
- Commit, push et déploiement seulement sur demande.
- `~/Documents/Projects/music_world_project` est une source en lecture seule.
