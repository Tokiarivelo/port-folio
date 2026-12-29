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
- Pas de contenu dans les composants : il vient de `useWords()`, dans la langue de la page (`useLiveWords()` pour ce qui reste d'une page à l'autre). Un lien interne passe par `to()`, sinon il ramène au français.
- Une page a une vraie route par langue (`pages:extend`), jamais d'`alias` : le routeur le prend pour la même page.
- Icône : `@lucide/vue`, ou `LinkIcon` pour un lien. Seule, elle porte un `aria-label` et la classe `tip`, qui le montre au survol et au clavier.
- Un `ref` ne contient jamais d'objet three (le proxy de Vue ralentirait chaque lecture).
- Styles : variables de `app/assets/main.css` et `<style scoped>`. Pas de couleur en dur si une variable existe.
- Interface en français d'abord, puis en anglais (`data/ui.ts`, `data/en.ts`), phrases courtes, verbes d'action sur les boutons.

## Accessibilité, à chaque composant

- Vrais éléments (`button`, `a`, `details`), focus visible, ordre de tabulation logique, cibles d'au moins 44 px.
- La couleur n'est jamais le seul repère : chaque catégorie a aussi sa silhouette (`CategoryGlyph.vue`).
- Contraste d'au moins 4,5:1 **sur le décor réel**, pas sur la couleur de fond théorique.
- `prefers-reduced-motion` coupe les transitions et fige le décor.
