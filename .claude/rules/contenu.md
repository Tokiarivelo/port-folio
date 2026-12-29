---
paths:
  - "app/data/**"
  - "public/images/**"
  - "scripts/capture-projects.mjs"
---

# Contenu du portfolio

- **Rien d'inventé.** Un fait vient du CV (`~/Downloads/LLM/CV_Tokiarivelo_v2.pdf`) ou du README public du projet. Pas de chiffre, client, durée ou technologie supposés. Un doute se pose en question.
- **Date** : celle du CV ; à défaut, l'année de création du dépôt (choix de l'auteur, 29 décembre 2026). Ni l'une ni l'autre : pas de date (DocAssist AI, IzI-R, CheckzatApp).
- **Projet privé ou client** : `restricted: true`, donc ni lien, ni capture, ni détail absent du CV. Un test le vérifie. Un dépôt GitLab privé qui n'est pas dans le CV n'est pas cité du tout.
- **Données personnelles** : ni téléphone, ni adresse postale. L'e-mail est celui du CV.
- **Captures** : pages publiques seulement. Jamais derrière une connexion, jamais de formulaire rempli, jamais de données d'un utilisateur réel à l'écran. Regarder chaque capture avant de la garder.
- **Liens** : vérifier qu'ils répondent et montrent bien le projet. Un lien mort se retire.
- **Deux langues** : tout texte de `portfolio.ts` a sa traduction dans `en.ts` (un test le vérifie). Mêmes faits, mêmes chiffres, mêmes liens.
- **Un texte change** : `pnpm cv`, puis `pnpm build && pnpm partage`. Un test échoue tant que le CV et les images de partage datent d'avant. Un projet retiré l'est donc aussi d'eux.
- Style : une phrase dit ce que fait le projet et pour qui. Ni superlatif, ni liste de technologies dans le résumé.
