<script setup lang="ts">
import { bottleneck, holds, paceOf, TARGET_FPS, type Bottleneck, type Pace } from '~/engine/gauge';
import type { World, WorldStats } from '~/engine/host';
import { TIERS, type Tier } from '~/engine/quality';

/**
 * Mesure du décor sur l'appareil même, ouverte par `?mesure` : aucune émulation ne remplace un vrai téléphone.
 * Rien n'est envoyé : le visiteur copie le résultat s'il le veut.
 */
const { world, still } = defineProps<{ world: World; still: boolean }>();

const NAMES: Record<Tier, string> = { high: 'Haute', balanced: 'Équilibrée', performance: 'Légère' };
const LIMITED: Record<Bottleneck, string> = { calcul: 'le calcul', pixels: 'les pixels', sommets: 'les sommets et les appels de dessin' };
const LONG_MINUTES = 10;

interface Row extends Pace { readonly tier: Tier; readonly stats: WorldStats; readonly limit: Bottleneck | null }

const live = ref<{ fps: number; stats: WorldStats } | null>(null);
const rows = ref<Row[]>([]);
/** Une ligne par minute ouverte : la cadence qui baisse trahit un téléphone qui chauffe, les objets qui s'ajoutent une fuite. */
const minutes = ref<{ fps: number; objects: number }[]>([]);
const doing = ref<string | null>(null);
const copied = ref(false);
const text = useTemplateRef('text');
let timer: ReturnType<typeof setInterval> | undefined;
let gone = false;

const number = (value: number, digits = 0): string => value.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits });
/** La cadence pendant `ms`, une fois passées les images de l'installation. */
async function collect(ms: number): Promise<Pace> {
  await world.record(1200);
  return paceOf(await world.record(ms));
}

async function measure(): Promise<void> {
  rows.value = [];
  copied.value = false;
  world.setStill(false); // immobile, il ne dessine rien à compter
  const { tier: before, scale } = world.stats();
  for (const tier of [...TIERS].reverse()) {
    if (gone) return;
    doing.value = `Qualité ${NAMES[tier].toLowerCase()}…`;
    await world.setTier(tier);
    const pace = await collect(5000);
    const stats = world.stats();
    let limit: Bottleneck | null = null;
    if (!holds(tier, pace.fps) && !gone) {
      doing.value = `Qualité ${NAMES[tier].toLowerCase()}, quatre fois moins de pixels…`;
      await world.setTier(tier, 0.5);
      limit = bottleneck(pace.fps, (await collect(2500)).fps, stats.workMs);
    }
    rows.value.push({ tier, ...pace, stats, limit });
  }
  if (!gone) await world.setTier(before, scale);
  world.setStill(still);
  doing.value = null;
}

async function endure(): Promise<void> {
  minutes.value = [];
  copied.value = false;
  world.setStill(false);
  // Sans cela, le téléphone éteint son écran avant la fin.
  const lock = await navigator.wakeLock?.request('screen').catch(() => null);
  for (let minute = 1; minute <= LONG_MINUTES && !gone; minute += 1) {
    doing.value = `Minute ${minute} sur ${LONG_MINUTES}…`;
    const { fps } = paceOf(await world.record(60_000));
    const { textures, geometries } = world.stats();
    minutes.value.push({ fps, objects: textures + geometries });
  }
  await lock?.release();
  world.setStill(still);
  doing.value = null;
}

const verdict = ({ tier, fps, limit }: Row): string => (limit ? `sous la cible de ${TARGET_FPS[tier]}, limité par ${LIMITED[limit]}` : holds(tier, fps) ? 'cible tenue' : `sous la cible de ${TARGET_FPS[tier]}`);

const report = computed(() => {
  if (!live.value || (!rows.value.length && !minutes.value.length)) return '';
  return [
    `Mesure du ${new Date().toLocaleDateString('fr-FR')}`,
    `Navigateur : ${navigator.userAgent}`,
    `Carte graphique : ${live.value.stats.card}`,
    `Écran : ${innerWidth} × ${innerHeight}, densité ${number(devicePixelRatio, 2)}`,
    ...rows.value.map((row) => `${NAMES[row.tier]} : ${number(row.fps)} images/s (${number(row.low)} au pire), calcul ${number(row.stats.workMs, 1)} ms, ${number(row.stats.pixels / 1e6, 2)} Mpx, ${row.stats.calls} appels, ${number(row.stats.triangles / 1000)} k triangles, ${verdict(row)}`),
    ...minutes.value.map(({ fps, objects }, i) => `Minute ${i + 1} : ${number(fps)} images/s, ${objects} objets en mémoire vidéo`),
  ].join('\n');
});

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(report.value);
    copied.value = true;
  } catch {
    text.value?.select(); // le presse-papiers est refusé hors HTTPS : le texte est prêt à être copié à la main
  }
}

const read = (): void => {
  const stats = world.stats();
  live.value = { fps: stats.frameMs ? 1000 / stats.frameMs : 0, stats };
};

onMounted(() => {
  read();
  timer = setInterval(read, 500);
});

onBeforeUnmount(() => {
  gone = true;
  clearInterval(timer);
});
</script>

<template>
  <details v-if="live" class="gauge paper" open>
    <summary>{{ number(live.fps) }} images/s</summary>
    <p>
      Qualité {{ NAMES[live.stats.tier].toLowerCase() }}, {{ number(live.stats.pixels / 1e6, 2) }} million de pixels,
      {{ live.stats.calls }} appels, {{ number(live.stats.triangles / 1000) }} k triangles, calcul {{ number(live.stats.workMs, 1) }}&nbsp;ms.
    </p>
    <p role="status">{{ doing ?? '' }}</p>
    <div class="actions">
      <button type="button" :disabled="doing !== null" @click="measure">Mesurer les trois qualités</button>
      <button type="button" :disabled="doing !== null" @click="endure">Suivre {{ LONG_MINUTES }} minutes</button>
      <button v-if="report" type="button" @click="copy">{{ copied ? 'Copié' : 'Copier le résultat' }}</button>
    </div>
    <textarea v-if="report" ref="text" :value="report" readonly rows="6" aria-label="Résultat de la mesure" />
  </details>
</template>

<style scoped>
.gauge {
  position: fixed;
  top: max(1rem, env(safe-area-inset-top));
  right: max(1rem, env(safe-area-inset-right));
  z-index: 5;
  width: min(24rem, 100vw - 2rem);
  max-height: calc(100svh - 7rem);
  padding: 0.5rem 1.25rem 1rem;
  background: rgb(9 19 34); /* il couvre le texte de la page */
  overflow-y: auto;
}

.gauge:not([open]) {
  width: auto;
  padding-bottom: 0.5rem;
}

summary {
  display: flex;
  align-items: center;
  min-height: 2.75rem;
  color: var(--warm);
  font-family: var(--serif);
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

button:disabled {
  opacity: 0.6;
  cursor: progress;
}

textarea {
  width: 100%;
  margin-top: 0.75rem;
  padding: 0.6rem;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: transparent;
  color: var(--text);
  font: inherit;
  resize: vertical;
}

/* Téléphone : en bas, pour laisser voir l'arbre qu'on mesure. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .gauge {
    inset: auto max(1rem, env(safe-area-inset-right)) max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
    width: auto;
    max-height: 50svh;
  }
}
</style>
