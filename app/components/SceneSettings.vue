<script setup lang="ts">
import type { Look, LookId } from '~/engine/looks';
import type { Tier } from '~/engine/quality';

/** Tous les réglages du décor derrière un seul bouton. Le volet est un `popover` : Échap et un appui à côté le ferment d'eux-mêmes. */
defineProps<{ looks: readonly Pick<Look, 'id' | 'label'>[]; look: LookId; tier: Tier | null; still: boolean; changing: boolean; replayable: boolean }>();
const emit = defineEmits<{ look: [id: string]; tier: [tier: string]; still: []; replay: [] }>();
const panel = useTemplateRef('panel');

const TIERS: Record<Tier, string> = { performance: 'Légère', balanced: 'Équilibrée', high: 'Haute' };
const value = (event: Event): string => (event.target as HTMLInputElement).value;

function replay(): void {
  panel.value?.hidePopover();
  emit('replay');
}
</script>

<template>
  <button type="button" class="open" popovertarget="reglages">Réglages</button>
  <section id="reglages" ref="panel" popover aria-labelledby="reglages-titre" class="paper">
    <h2 id="reglages-titre">Réglages du décor</h2>
    <fieldset class="tiers">
      <legend>Qualité</legend>
      <label v-for="(label, id) in TIERS" :key="id"><input type="radio" name="qualite" :value="id" :checked="tier === id" @change="emit('tier', value($event))"> {{ label }}</label>
    </fieldset>
    <fieldset class="looks" :disabled="changing">
      <legend>Version de l’arbre</legend>
      <label v-for="{ id, label } in looks" :key="id"><input type="radio" name="version" :value="id" :checked="look === id" @change="emit('look', value($event))"> {{ label.split(' · ').pop() }}</label>
    </fieldset>
    <fieldset class="motion">
      <legend>Mouvement</legend>
      <label><input type="checkbox" :checked="!still" @change="emit('still')"> Décor animé</label>
      <button v-if="replayable" type="button" @click="replay">Revoir la croissance</button>
    </fieldset>
    <div class="help">
      <h3>Se déplacer</h3>
      <dl>
        <dt>Tourner</dt><dd>glisser, ou flèches ← →</dd>
        <dt>Approcher</dt><dd>molette, deux doigts, ou + et −</dd>
        <dt>Revenir</dt><dd>Échap</dd>
      </dl>
    </div>
  </section>
</template>

<style scoped>
#reglages {
  position: fixed;
  inset: auto max(1rem, env(safe-area-inset-right)) calc(max(1rem, env(safe-area-inset-bottom)) + 3.5rem) auto;
  width: min(21rem, 100vw - 2rem);
  max-height: calc(100svh - 6rem);
  padding: 1.5rem 1.6rem;
  background: rgb(9 19 34 / 0.97); /* il s'ouvre parfois sur du texte */
  overflow-y: auto;
  color: var(--text);
  font-size: 1rem;
  opacity: 0;
  transform: translateY(0.75rem);
  transition: opacity 0.2s ease-in, transform 0.2s ease-in, display 0.2s allow-discrete, overlay 0.2s allow-discrete;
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
