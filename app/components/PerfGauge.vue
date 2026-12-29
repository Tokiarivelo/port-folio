<script setup lang="ts">
import { bottleneck, holds, paceOf, TARGET_FPS, type Bottleneck, type Pace } from '~/engine/gauge';
import type { World, WorldStats } from '~/engine/host';
import { lookOf } from '~/engine/looks';
import { TIERS, type Tier } from '~/engine/choices';
import { TIER_SETTINGS } from '~/engine/quality';

/**
 * Mesure du décor sur l'appareil même, ouverte par `?mesure` : aucune émulation ne remplace un vrai téléphone.
 * Rien n'est envoyé : le visiteur copie le résultat s'il le veut.
 */
const { world, still } = defineProps<{ world: World; still: boolean }>();
/** Pendant la mesure des trois qualités, les réglages se ferment : un changement mélangerait deux qualités sur une ligne. */
const emit = defineEmits<{ busy: [on: boolean] }>();

const NAMES: Record<Tier, string> = { high: 'Haute', balanced: 'Équilibrée', performance: 'Légère' };
const LIMITED: Record<Bottleneck, string> = { calcul: 'le calcul', pixels: 'les pixels', sommets: 'les sommets et les appels de dessin' };
const LONG_MINUTES = 10;

interface Row extends Pace {
  readonly stats: WorldStats;
  /** Cadence avec quatre fois moins de pixels, essayée seulement sous la cible. */
  readonly quarter: number | null;
  readonly limit: Bottleneck | null;
  readonly mixed: boolean;
}
interface Minute extends Pace {
  /** Chaque réglage vu pendant la minute, dans l'ordre. Un seul, sauf si quelqu'un l'a changé. */
  readonly settings: readonly string[];
  readonly objects: number;
}

const live = ref<{ fps: number; stats: WorldStats } | null>(null);
/** Les mesures des versions déjà essayées restent : on les compare en changeant d'arbre dans les réglages. */
const rows = ref<Row[]>([]);
/** Une ligne par minute ouverte : la cadence qui baisse trahit un téléphone qui chauffe, les objets qui s'ajoutent une fuite. */
const minutes = ref<Minute[]>([]);
const doing = ref<string | null>(null);
const copied = ref(false);
const text = useTemplateRef('text');
let seen = new Set<string>();
let timer: ReturnType<typeof setInterval> | undefined;
let gone = false;

const number = (value: number, digits = 0): string => value.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits });
const tree = ({ look }: WorldStats): string => lookOf(look).label;
const quality = ({ tier, scale }: WorldStats): string => `qualité ${NAMES[tier].toLowerCase()}${scale < 1 ? ` à ${number(scale * 100)} % de sa finesse` : ''}`;
const size = ({ width, height }: WorldStats): string => `${width} × ${height} pixels dessinés (${number((width * height) / 1e6, 2)} Mpx)`;
const pace = ({ fps, usual, low }: Pace): string => `${number(fps)} images/s en moyenne (${number(usual)} le plus souvent, ${number(low)} au pire)`;

/** Ce que cette qualité dessine, en clair. */
function content(tier: Tier): string {
  const { mirror, bloom, shadow, treeDetail, waveOctaves, grass, fireflies, mist, rays, caustics } = TIER_SETTINGS[tier];
  return [
    mirror ? `reflet de l’arbre à ${number(mirror * 100)} %` : 'reflet du ciel seul',
    shadow ? `ombre ${shadow}` : 'sans ombre',
    bloom ? 'image HDR avec halos' : 'image directe',
    treeDetail ? 'arbre complet' : 'arbre allégé',
    `${waveOctaves} tailles de vagues`, `herbe ${number(grass)} au plus`, `${fireflies} lucioles`, `${mist} nappes de brume`, `${rays} rayons`,
    caustics ? 'lumière sous l’eau' : 'sans lumière sous l’eau',
  ].join(', ');
}

function read(): void {
  const stats = world.stats();
  seen.add(`${tree(stats)}, ${quality(stats)}`);
  live.value = { fps: stats.frameMs ? 1000 / stats.frameMs : 0, stats };
}

/** La cadence pendant `ms`, une fois passées les images de l'installation. */
async function collect(ms: number): Promise<Pace> {
  await world.record(1200);
  seen = new Set();
  return paceOf(await world.record(ms));
}

async function measure(): Promise<void> {
  copied.value = false;
  emit('busy', true);
  world.setStill(false); // immobile, il ne dessine rien à compter
  const { tier: before, scale, look } = world.stats();
  rows.value = rows.value.filter((row) => row.stats.look !== look);
  for (const tier of [...TIERS].reverse()) {
    if (gone) return;
    doing.value = `Qualité ${NAMES[tier].toLowerCase()}…`;
    await world.setTier(tier);
    const found = await collect(5000);
    read();
    const stats = world.stats();
    const mixed = seen.size > 1 || stats.tier !== tier;
    let quarter: number | null = null;
    if (!holds(tier, found.fps) && !gone) {
      doing.value = `Qualité ${NAMES[tier].toLowerCase()}, quatre fois moins de pixels…`;
      await world.setTier(tier, 0.5);
      quarter = (await collect(2500)).fps;
    }
    rows.value.push({ ...found, stats, quarter, limit: quarter === null ? null : bottleneck(found.fps, quarter, stats.workMs), mixed });
  }
  if (!gone) await world.setTier(before, scale);
  world.setStill(still);
  emit('busy', false);
  doing.value = null;
}

async function endure(): Promise<void> {
  minutes.value = [];
  copied.value = false;
  world.setStill(false);
  // Sans cela, le téléphone éteint son écran avant la fin.
  const lock = await navigator.wakeLock?.request('screen').catch(() => null);
  for (let minute = 1; minute <= LONG_MINUTES && !gone; minute += 1) {
    doing.value = `Minute ${minute} sur ${LONG_MINUTES}. Gardez la même qualité et le même arbre pour voir s’il chauffe.`;
    seen = new Set();
    read();
    const found = paceOf(await world.record(60_000));
    read();
    const { textures, geometries } = world.stats();
    minutes.value.push({ ...found, settings: [...seen], objects: textures + geometries });
  }
  await lock?.release();
  world.setStill(still);
  doing.value = null;
}

function verdict({ stats, fps, limit, quarter, mixed }: Row): string {
  if (mixed) return 'À REFAIRE : un réglage a changé pendant la mesure';
  if (holds(stats.tier, fps)) return `cible de ${TARGET_FPS[stats.tier]} tenue`;
  return `sous la cible de ${TARGET_FPS[stats.tier]}, limité par ${LIMITED[limit!]} (${number(quarter!)} images/s avec quatre fois moins de pixels)`;
}

const report = computed(() => {
  if (!live.value || (!rows.value.length && !minutes.value.length)) return '';
  const { stats } = live.value;
  const { deviceMemory } = navigator as { deviceMemory?: number };
  const lines = [
    `Mesure du ${new Date().toLocaleString('fr-FR')}`,
    `Navigateur : ${navigator.userAgent}`,
    `Carte graphique : ${stats.card}`,
    `Appareil : ${navigator.hardwareConcurrency} cœurs${deviceMemory ? `, ${deviceMemory} Go de mémoire ou plus` : ''}, moteur ${stats.apart ? 'dans un worker' : 'dans la page'}`,
    `Écran : ${innerWidth} × ${innerHeight}, densité ${number(devicePixelRatio, 2)}`,
  ];
  rows.value.forEach((row, i) => {
    if (row.stats.look !== rows.value[i - 1]?.stats.look) lines.push('', `Arbre : ${tree(row.stats)}`);
    lines.push(
      `${NAMES[row.stats.tier]} : ${pace(row)}, ${verdict(row)}`,
      `  ${size(row.stats)}, ${row.stats.calls} appels, ${number(row.stats.triangles / 1000)} k triangles, calcul ${number(row.stats.workMs, 1)} ms par image`,
      `  ${content(row.stats.tier)}`,
    );
  });
  if (minutes.value.length) lines.push('', 'Suivi dans la durée');
  minutes.value.forEach((minute, i) => lines.push(`Minute ${i + 1} : ${pace(minute)}, ${minute.objects} objets en mémoire vidéo, ${minute.settings.length > 1 ? `réglage changé : ${minute.settings.join(' → ')}` : minute.settings[0]}`));
  return lines.join('\n');
});

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(report.value);
    copied.value = true;
  } catch {
    text.value?.select(); // le presse-papiers est refusé hors HTTPS : le texte est prêt à être copié à la main
  }
}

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
    <p><strong>{{ tree(live.stats) }}</strong>, {{ quality(live.stats) }}</p>
    <p>
      {{ size(live.stats) }}, {{ live.stats.calls }} appels, {{ number(live.stats.triangles / 1000) }} k triangles,
      calcul {{ number(live.stats.workMs, 1) }}&nbsp;ms.
    </p>
    <p role="status">{{ doing ?? '' }}</p>
    <div class="actions">
      <button type="button" :disabled="doing !== null" @click="measure">Mesurer les trois qualités</button>
      <button type="button" :disabled="doing !== null" @click="endure">Suivre {{ LONG_MINUTES }} minutes</button>
      <button v-if="report" type="button" @click="copy">{{ copied ? 'Copié' : 'Copier le résultat' }}</button>
    </div>
    <textarea v-if="report" ref="text" :value="report" readonly rows="8" aria-label="Résultat de la mesure" />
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
