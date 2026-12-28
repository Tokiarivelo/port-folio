# Méthode de travail

- Langue : français pour les réponses, les textes, les commentaires et la documentation. Identifiants de code en anglais.
- **Une phase à la fois** (`docs/phases/`). Ne pas générer toute l'application d'un coup. Une phase finit quand ses critères sont vérifiés et cochés, preuve à l'appui.
- Début de séance : skill `start`. Fin de séance : skill `handoff`.
- Avant de dire « terminé » : `pnpm check`, puis `pnpm look` si le rendu a pu changer, et **regarder les images**.
- Tests : logique pure dans `tests/unit` (Vitest, sans DOM, quelques secondes). Le rendu se vérifie avec `pnpm look`. Pas de test qui recopie le code.
- Dire ce qui n'a pas été vérifié (téléphone réel, autre navigateur).
- Choix qui engage la suite : une ligne dans `docs/decisions.md`.
- Commit, push et déploiement seulement sur demande.
- `~/Documents/Projects/music_world_project` est une source en lecture seule.
