# The World Tree

Portfolio immersif : un arbre-monde dans la nuit, dont chaque fleur est un projet, une expérience ou une compétence. Nuxt 4 généré en statique, TypeScript, three.js. **Front seulement, pas de backend.** Répondre et écrire en français.

- Reprendre le travail : `docs/handoff.md`, puis la phase en cours dans `docs/phases/`.
- Règles : `.claude/rules/`. Celles sans `paths` valent partout : architecture, **mobile**, performance, workflow.
- Méthodes : `.claude/skills/`.

| Tâche | Skill |
|---|---|
| Commencer, terminer une séance | `start`, `handoff` |
| Demande visuelle vague | `game-dev-terms` |
| Matière, lumière, effet | `pro-render` |
| Ciel, lac, île, décor | `night-landscape` |
| Modèle 3D | `blender-assets` |
| Animation, caméra | `motion-design` |
| Contrôler une image, le poids, la fluidité | `verify-scene` |
| Projets, CV, captures | `portfolio-content` |

```bash
pnpm dev        # serveur de développement
pnpm check      # types, lint, tests, génération, poids (environ 45 s)
pnpm look       # images de contrôle dans tests/visual/out
pnpm visit      # parcours d'un visiteur : mémoire, pause, navigation, perte du GPU
pnpm access     # téléphone, contraste, clavier, zoom à 200 %
pnpm mesure     # triangles, mémoire, poids, chargement ; `?mesure` dans l'adresse pour un vrai appareil
pnpm artefact   # le décor seul, avec ses versions, dans build/artefact
```

`pnpm look`, `pnpm visit` et `pnpm mesure` lisent le site généré : lancer `pnpm build` avant, ou donner l'adresse du serveur de développement.
