# The World Tree

Un portfolio qu'on explore comme un lieu : un lac la nuit, une île, une graine qui deviendra un arbre dont chaque fleur raconte un projet. Le contenu reste complet et rapide sans la 3D.

## Démarrer

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

Node 24.15 ou plus récent est recommandé par Nuxt 4.7.

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm build` | Génère le site dans `.output/public`, à déposer sur n'importe quel hébergeur statique |
| `pnpm preview` | Le sert sur http://127.0.0.1:4173 |
| `pnpm check` | Types, lint, tests, génération, budget de poids |
| `pnpm look` | Images de contrôle : trois qualités, téléphone, sans WebGL, mouvement réduit |
| `pnpm visit` | Parcours d'un visiteur dans un vrai navigateur |
| `pnpm mesure` | Triangles, mémoire, poids, chargement en 4G lente |
| `pnpm run access` | Largeurs, cibles au doigt, contraste, clavier |
| `pnpm firefox` | Le parcours dans un vrai Firefox |
| `pnpm webkit` | Le parcours dans WebKit, le moteur de Safari |
| `pnpm son` | Mesure les sons et construit leur page d'écoute |
| `pnpm cv` | Refait le CV en PDF, en français et en anglais, à partir des textes du site |
| `pnpm partage` | Refait les images de partage, une par fleur et par langue |
| `pnpm captures` | Refait les captures des projets publics |

`?version=1..5` choisit l'arbre et `?qualite=performance|balanced|high` la qualité : l'adresse les prend quand on règle le décor, et « Copier le lien vers ces réglages » la partage. `?t=12` fige le décor.

## Où trouver quoi

| Dossier | Contenu |
|---|---|
| `app/data/portfolio.ts` | Tous les textes. C'est le fichier à modifier pour mettre à jour le portfolio |
| `app/data/en.ts` | Leur traduction anglaise, servie sous `/en` |
| `app/data/site.ts` | L'adresse du site, à changer avec le domaine |
| `modules/publication.ts` | Politique de sécurité, plan du site, licences |
| `app/pages`, `app/components` | Les pages |
| `app/engine` | Le décor 3D, sans dépendance à Vue |
| `app/sound` | Le son, calculé dans le navigateur |
| `docs/phases` | Le plan, phase par phase |
| `docs/decisions.md` | Les choix et leurs raisons |
| `docs/cahier-des-charges.md` | La vision d'origine |
| `references` | Images d'inspiration, jamais publiées |
| `.claude` | Règles et méthodes pour travailler avec Claude Code |
