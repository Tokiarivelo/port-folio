<script setup lang="ts">
/** La graine s'emplit d'or à mesure que le décor arrive. Elle n'attend rien ni personne : la page se lit déjà. */
defineProps<{ progress: number; label: string; text: string }>();
</script>

<template>
  <div class="seed" role="progressbar" :aria-label="label" :aria-valuenow="Math.round(progress * 100)" aria-valuemin="0" aria-valuemax="100">
    <svg viewBox="0 0 48 60" width="40" height="50" aria-hidden="true">
      <defs><clipPath id="graine"><path d="M24 2C35 8 44 20 44 34 44 48 35 58 24 58S4 48 4 34C4 20 13 8 24 2Z" /></clipPath></defs>
      <g clip-path="url(#graine)">
        <rect width="48" height="60" class="shell" />
        <rect width="48" height="60" class="gold" :style="{ transform: `translateY(${(1 - progress) * 100}%)` }" />
      </g>
      <path class="lines" d="M24 2C35 8 44 20 44 34 44 48 35 58 24 58S4 48 4 34C4 20 13 8 24 2ZM24 4V57M24 18 11 13M24 18 37 13M24 30 5 24M24 30 43 24M24 42 6 38M24 42 42 38M24 53 13 50M24 53 35 50" />
    </svg>
    <span>{{ text }}</span>
  </div>
</template>

<style scoped>
/* Un chargement court ne montre rien : la graine n'apparaît qu'après une demi-seconde. */
.seed {
  position: fixed;
  right: max(1rem, env(safe-area-inset-right));
  bottom: max(1rem, env(safe-area-inset-bottom));
  z-index: 2;
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 0.5rem 1rem 0.5rem 0.75rem;
  border-radius: 4px;
  background: var(--paper);
  color: var(--warm);
  pointer-events: none;
  animation: seed-in 0.4s 0.5s var(--ease-out) backwards;
}

.seed svg {
  width: 1.75rem;
  height: auto;
}

@keyframes seed-in {
  from {
    opacity: 0;
  }
}

/* Première visite : l'île est nue, la graine attend là où la noix va tomber. */
:global(html.a-naitre .seed) {
  right: auto;
  bottom: auto;
  top: 46%;
  left: 67%;
  flex-direction: column;
  padding: 0;
  background: none;
  text-shadow: 0 0 1rem var(--night), 0 0 0.35rem var(--night);
  translate: -50% -50%;
}

:global(html.a-naitre .seed svg) {
  width: 3rem;
}

.shell {
  fill: rgb(7 17 31 / 0.75);
}

.gold {
  fill: var(--gold);
  fill-opacity: 0.8;
  transform-box: fill-box;
  transition: transform 0.35s var(--ease-out);
}

.lines {
  fill: none;
  stroke: var(--warm);
  stroke-width: 1.2;
}

@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .seed {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    bottom: auto;
  }

  :global(html.a-naitre .seed) {
    top: 24svh;
    left: 50%;
  }
}
</style>
