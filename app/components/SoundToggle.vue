<script setup lang="ts">
import { Volume2, VolumeX } from '@lucide/vue';
import type { Ui } from '~/data/ui';

defineProps<{ ui: Ui; on: boolean }>();
const emit = defineEmits<{ toggle: [] }>();
</script>

<template>
  <button type="button" class="icon tip" :aria-label="on ? ui.mute : ui.unmute" @click="emit('toggle')"><component :is="on ? Volume2 : VolumeX" /></button>
</template>
