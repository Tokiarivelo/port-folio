<script setup lang="ts">
import { Gauge, Link, Maximize, Minimize, Move, RotateCcw, Settings, Trees, Volume2, Wind } from '@lucide/vue';
import type { Ui } from '~/data/ui';
import { LOOK_IDS, type LookId } from '~/engine/choices';
import type { Tier } from '~/engine/quality';

/** Tous les réglages du décor derrière un seul bouton. Le volet est un `popover` : Échap et un appui à côté le ferment d'eux-mêmes. */
defineProps<{ ui: Ui; look: LookId; tier: Tier | null; still: boolean; changing: boolean; replayable: boolean; sound: boolean; volume: number; wide: boolean }>();
const emit = defineEmits<{ wide: []; share: []; look: [id: string]; tier: [tier: string]; still: []; replay: []; sound: []; volume: [percent: number] }>();
const panel = useTemplateRef('panel');

const value = (event: Event): string => (event.target as HTMLInputElement).value;

/** L'adresse dit déjà l'arbre et la qualité (`address`, WorldStage.vue) : il reste à la copier. */
const copied = ref(false);
async function share(): Promise<void> {
  emit('share');
  await navigator.clipboard.writeText(location.href).then(() => { copied.value = true; }, () => {});
  setTimeout(() => { copied.value = false; }, 2400);
}

function replay(): void {
  panel.value?.hidePopover();
  emit('replay');
}
</script>

<template>
  <!-- Un seul bouton pour effacer les textes et les ramener : il garde sa place, et le clavier y reste. -->
  <button type="button" :class="wide ? 'with-icon' : 'icon tip end'" :aria-label="wide ? undefined : ui.wide" @click="emit('wide')"><component :is="wide ? Minimize : Maximize" />{{ wide ? ui.details : '' }}</button>
  <button type="button" class="icon tip end" popovertarget="reglages" :aria-label="ui.settings"><Settings /></button>
  <section id="reglages" ref="panel" popover aria-labelledby="reglages-titre" class="paper">
    <!-- Le contenu défile, pas le cadre : son filet barrerait le texte. -->
    <div class="inside">
      <h2 id="reglages-titre">{{ ui.settingsTitle }}</h2>
      <fieldset class="tiers">
        <legend><Gauge />{{ ui.quality }}</legend>
        <label v-for="(label, id) in ui.tiers" :key="id"><input type="radio" name="qualite" :value="id" :checked="tier === id" @change="emit('tier', value($event))"> {{ label }}</label>
      </fieldset>
      <fieldset class="motion">
        <legend><Wind />{{ ui.motion }}</legend>
        <label><input type="checkbox" :checked="!still" @change="emit('still')"> {{ ui.animated }}</label>
        <button v-if="replayable" type="button" class="with-icon" @click="replay"><RotateCcw />{{ ui.replay }}</button>
      </fieldset>
      <fieldset class="sound">
        <legend><Volume2 />{{ ui.sound }}</legend>
        <label><input type="checkbox" :checked="sound" @change="emit('sound')"> {{ ui.hear }}</label>
        <label class="volume">{{ ui.volume }} <input type="range" min="10" max="100" step="5" :value="volume" :disabled="!sound" @input="emit('volume', Number(value($event)))"></label>
      </fieldset>
      <fieldset class="looks" :disabled="changing">
        <legend><Trees />{{ ui.version }}</legend>
        <label v-for="id in LOOK_IDS" :key="id"><input type="radio" name="version" :value="id" :checked="look === id" @change="emit('look', value($event))"> {{ ui.looks[id] }}</label>
      </fieldset>
      <button type="button" class="with-icon share" aria-live="polite" @click="share"><Link />{{ copied ? ui.shared : ui.share }}</button>
      <div class="help">
        <h3><Move />{{ ui.move }}</h3>
        <dl>
          <template v-for="[action, how] in ui.help" :key="action"><dt>{{ action }}</dt><dd>{{ how }}</dd></template>
        </dl>
      </div>
    </div>
  </section>
</template>

<style scoped>
#reglages {
  position: fixed;
  inset: auto max(1rem, env(safe-area-inset-right)) calc(max(1rem, env(safe-area-inset-bottom)) + 3.5rem) auto;
  width: min(21rem, 100vw - 2rem);
  max-height: calc(100svh - 6rem);
  padding: 0;
  background: rgb(9 19 34 / 0.97); /* il s'ouvre parfois sur du texte */
  overflow: clip;
  color: var(--text);
  font-size: 1rem;
  opacity: 0;
  transform: translateY(0.75rem);
  transition: opacity 0.2s ease-in, transform 0.2s ease-in, display 0.2s allow-discrete, overlay 0.2s allow-discrete;
}

.inside {
  max-height: inherit;
  padding: 1.5rem 1.6rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}

#reglages:popover-open {
  opacity: 1;
  transform: none;
  transition-duration: 0.3s;
  transition-timing-function: var(--ease-out);
}

@starting-style {
  #reglages:popover-open {
    opacity: 0;
    transform: translateY(0.75rem);
  }
}

h2 {
  font-size: 1.5rem;
}

fieldset,
.help {
  margin-top: 1.1rem;
  padding: 0.9rem 0 0;
  border: 0;
  border-top: 1px solid var(--line);
}

/* La légende garde son rôle, mais se place comme un titre sous le filet. */
legend {
  float: left;
  width: 100%;
  margin-bottom: 0.25rem;
}

legend,
h3 {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  padding: 0;
  color: var(--warm);
  font-family: var(--serif);
  font-size: 1.125rem;
  font-weight: 500;
}

label {
  display: inline-flex;
  gap: 0.6rem;
  align-items: center;
  min-height: 2.75rem;
  margin-right: 1rem;
  cursor: pointer;
}

.looks label {
  width: calc(50% - 1rem);
}

fieldset:disabled {
  opacity: 0.6;
}

input {
  width: 1.15rem;
  height: 1.15rem;
  margin: 0;
  accent-color: var(--gold);
}

.motion button {
  margin-top: 0.35rem;
}

.share {
  margin-top: 0.6rem;
}

.volume {
  display: flex;
  margin-right: 0;
}

.volume input {
  flex: 1;
  min-width: 0;
  height: 2.75rem; /* toute la hauteur se prend au doigt */
}

.volume:has(:disabled) {
  opacity: 0.6;
}

dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.35rem 1rem;
  margin-top: 0.5rem;
}

dt {
  color: var(--moon);
}

@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  #reglages {
    inset: calc(max(0.75rem, env(safe-area-inset-top)) + 3.25rem) max(1rem, env(safe-area-inset-right)) auto auto;
    transform: translateY(-0.75rem);
  }

  @starting-style {
    #reglages:popover-open {
      transform: translateY(-0.75rem);
    }
  }
}
</style>
