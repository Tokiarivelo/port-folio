---
name: portfolio-content
description: Ajouter ou mettre à jour un projet, une expérience, une compétence ou une capture du portfolio à partir du CV, de GitHub (gh) et de GitLab (glab), sans rien inventer ni exposer un projet privé. À utiliser pour toute modification de app/data/portfolio.ts ou de public/images/projets.
---

# Contenu du portfolio

Règle : `.claude/rules/contenu.md`.

1. **Source** : dernier CV dans `~/Downloads/LLM/`, puis README du dépôt.
   ```bash
   gh repo list --limit 100 --json name,visibility,description,homepageUrl,pushedAt
   glab repo list --per-page 100
   ```
   Dépôt privé : on peut le lire pour comprendre, on n'écrit que ce que le CV dit déjà.
2. **Écrire** l'entrée dans `app/data/portfolio.ts`. `id` stable (c'est l'adresse et l'ancrage dans l'arbre), `summary` en une phrase, trois `details` au plus : problème, ce qui a été fait, résultat constaté.
3. **Lien** : l'ouvrir. Un gabarit par défaut, une erreur ou un écran de connexion ne se publie pas.
4. **Capture** : ajouter la page à `scripts/capture-projects.mjs`, `pnpm captures <id>`, puis regarder l'image. Écran de chargement, fenêtre d'accueil ou donnée personnelle visible : recommencer. Texte alternatif qui décrit l'écran.
5. **Traduire** dans `app/data/en.ts` : mêmes faits, mêmes chiffres.
6. **Refaire ce qui en dépend** : `pnpm cv`, puis `pnpm build && pnpm partage`. Regarder les PDF (deux pages au plus) et la nouvelle image.
7. **Contrôle** : `pnpm test`, puis `/fleur/<id>` et `/en/fleur/<id>`.
8. Faire relire à la personne toute formulation qui ne vient pas mot pour mot du CV.
