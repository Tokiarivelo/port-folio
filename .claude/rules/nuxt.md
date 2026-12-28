---
paths:
  - "app/**/*.vue"
  - "app/composables/**"
  - "app/assets/**"
  - "nuxt.config.ts"
---

# Nuxt et Vue

- Nuxt 4, `<script setup lang="ts">`, TypeScript strict. Pas de `any`, pas de `!` sur une donnée venue de l'extérieur.
- Tout est prérendu : aucune page ne dépend d'un serveur. Une nouvelle route dynamique s'ajoute à `nitro.prerender.routes`.
- `window`, `document`, `localStorage` : seulement dans `onMounted` ou un gestionnaire d'événement.
- Pas de contenu dans les composants : il vient de `~/data/portfolio`.
- Un `ref` ne contient jamais d'objet three (le proxy de Vue ralentirait chaque lecture).
- Styles : variables de `app/assets/main.css` et `<style scoped>`. Pas de couleur en dur si une variable existe.
- Interface en français, phrases courtes, verbes d'action sur les boutons.

## Accessibilité, à chaque composant

- Vrais éléments (`button`, `a`, `details`), focus visible, ordre de tabulation logique, cibles d'au moins 44 px.
- La couleur n'est jamais le seul repère : chaque catégorie a aussi sa silhouette (`CategoryGlyph.vue`).
- Contraste d'au moins 4,5:1 **sur le décor réel**, pas sur la couleur de fond théorique.
- `prefers-reduced-motion` coupe les transitions et fige le décor.
