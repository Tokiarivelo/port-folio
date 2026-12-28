<script setup lang="ts">
import { parseTier, TIERS, type Tier } from '~/engine/quality';
import type { World } from '~/engine/host';

// Le décor derrière toutes les pages. Le HTML est complet et lisible sans lui : il n'arrive qu'une fois la page affichée.
const LABELS: Record<Tier, string> = { performance: 'Qualité légère', balanced: 'Qualité équilibrée', high: 'Qualité haute' };

const canvas = useTemplateRef('canvas');
const ready = ref(false);
/** `waiting` : économie de données, le visiteur décide. `off` : pas de WebGL, l'image fixe reste. */
const state = ref<'loading' | 'waiting' | 'on' | 'off'>('loading');
const still = ref(false);
const { shown, restore, choose } = useQuality();
let world: World | null = null;
let gone = false;

async function open(): Promise<void> {
  if (!canvas.value) return;
  state.value = 'loading';
  try {
    const { createWorld } = await import('~/engine/host');
    const at = Number(new URLSearchParams(location.search).get('t') ?? Number.NaN);
    world = await createWorld(canvas.value, {
      tier: restore(parseTier),
      still: still.value,
      at: Number.isFinite(at) ? at : undefined,
      cloudsUrl: '/nuages.webp',
      onTier: (tier) => { shown.value = tier; },
    });
    if (gone) return world.dispose();
    (window as { __world?: World }).__world = world;
    state.value = 'on';
    ready.value = true;
  } catch (error) {
    console.warn('Décor 3D indisponible, image fixe conservée.', error);
    state.value = 'off';
  }
}

function pick(event: Event): void {
  const tier = parseTier((event.target as HTMLSelectElement).value);
  if (!tier) return;
  choose(tier);
  world?.setTier(tier);
}

function toggleStill(): void {
  still.value = !still.value;
  world?.setStill(still.value);
}

function look(event: PointerEvent): void {
  if (event.pointerType === 'mouse') world?.look((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
}

onMounted(() => {
  still.value = matchMedia('(prefers-reduced-motion: reduce)').matches;
  addEventListener('pointermove', look, { passive: true });
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) state.value = 'waiting';
  else if ('requestIdleCallback' in window) requestIdleCallback(() => void open(), { timeout: 1200 });
  else setTimeout(() => void open(), 200);
});

onBeforeUnmount(() => {
  gone = true;
  removeEventListener('pointermove', look);
  world?.dispose();
});
</script>

<template>
  <div class="stage" :class="{ ready }">
    <canvas ref="canvas" aria-hidden="true" />
  </div>
  <!-- Hors du décor : dedans, les commandes passeraient sous la page. -->
  <div class="controls">
    <button v-if="state === 'waiting'" type="button" @click="open">Afficher le décor 3D</button>
    <template v-else-if="state === 'on'">
      <button type="button" @click="toggleStill">{{ still ? 'Animer' : 'Figer' }}</button>
      <select :value="shown" aria-label="Qualité du décor" @change="pick">
        <option v-for="tier in TIERS" :key="tier" :value="tier">{{ LABELS[tier] }}</option>
      </select>
    </template>
  </div>
</template>

<style scoped>
.stage {
  position: fixed;
  inset: 0;
  z-index: -1;
  background: #0a1626 url('/nuit.webp') 50% 50% / cover no-repeat;
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 1.2s var(--ease-out);
}

.ready canvas {
  opacity: 1;
}

/* Le voile sert la lecture du texte ; en CSS, il ne coûte rien au moteur. */
.stage::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(7 17 31 / 0.78), rgb(7 17 31 / 0.45) 34%, transparent 58%);
  pointer-events: none;
}

.controls {
  position: fixed;
  right: max(1rem, env(safe-area-inset-right));
  bottom: max(1rem, env(safe-area-inset-bottom));
  z-index: 2;
  display: flex;
  gap: 0.5rem;
  align-items: center;
  font-size: 0.875rem;
}

@media (max-width: 47.99rem) {
  .stage::after {
    background: linear-gradient(0deg, rgb(7 17 31 / 0.92) 30%, transparent 66%);
  }

  .controls {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    bottom: auto;
  }
}
</style>
