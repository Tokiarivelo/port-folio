<script setup lang="ts">
import type { Category } from '~/data/portfolio';

/** Une couronne de pétales : nombre, longueur, demi-largeur, place du ventre (0 à 1), pointe (1 aiguë, 0 ronde), rotation. */
type Crown = readonly [count: number, length: number, wide: number, belly: number, point: number, turn: number];

// La planche botanique de chaque espèce, au trait. Mêmes proportions que les fleurs de l'arbre (app/engine/views/flowers.ts).
const CROWNS: Record<Category, readonly Crown[]> = {
  projet: [[5, 100, 56, 0.72, 0.1, 0]],
  experience: [[8, 100, 27, 0.5, 0.9, 0], [8, 70, 20, 0.5, 0.9, 0.5]],
  competence: [[6, 104, 18, 0.32, 1, 0], [6, 60, 13, 0.32, 1, 0.5]],
  creation: [[4, 98, 62, 0.66, 0.12, 0.5]],
  parcours: [[3, 104, 48, 0.48, 0.8, 0], [3, 72, 15, 0.42, 1, 0.5]],
};

const props = defineProps<{ category: Category }>();

const n = (value: number): string => value.toFixed(1);

function petal([, length, wide, belly, point]: Crown): string {
  const tip = wide * (1 - point) * 0.75;
  const waist = -length * belly;
  const shoulder = -length * (belly + (1 - belly) * 0.6);
  const side = (s: number): string => `M0 -9C${n(s * wide * 0.3)} ${n(waist * 0.4)} ${n(s * wide)} ${n(waist * 0.6)} ${n(s * wide)} ${n(waist)}C${n(s * wide)} ${n(shoulder)} ${n(s * tip)} ${n(-length)} 0 ${n(-length)}`;
  // Les nervures partent de la base et s'écartent vers le bord.
  const veins = [-0.62, -0.3, 0, 0.3, 0.62].map((s) => `M0 -14Q${n(s * wide * 0.35)} ${n(waist * 0.6)} ${n(s * wide * 0.95)} ${n(-length * (0.86 - Math.abs(s) * 0.22))}`);
  return side(-1) + side(1) + (wide > 24 ? veins : veins.slice(2, 3)).join('');
}

const petals = computed(() => CROWNS[props.category].flatMap((crown) => {
  const d = petal(crown);
  return Array.from({ length: crown[0] }, (_, i) => ({ d, turn: n(((i + crown[5]) * 360) / crown[0]) }));
}));
</script>

<template>
  <svg viewBox="-120 -120 240 430" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round">
    <path d="M4 10C18 90 -14 170 6 306M9 27C22 96 -8 172 12 306" />
    <path d="M7 150C44 104 86 104 108 122 84 156 40 164 7 150ZM7 150C44 136 76 128 108 122M40 139 52 116M40 139 58 151M66 131 80 114M66 131 82 141" />
    <path d="M-1 214C-34 172 -74 168 -98 184 -76 216 -34 226 -1 214ZM-1 214C-36 202 -66 192 -98 184M-32 203 -42 180M-32 203 -52 212M-58 194 -70 177" />
    <path v-for="({ d, turn }, i) in petals" :key="i" :d="d" :transform="`rotate(${turn})`" />
    <circle r="9" /><circle r="4" />
  </svg>
</template>
