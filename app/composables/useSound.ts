import type { Category } from '~/data/portfolio';
import type { Sound } from '~/sound/synth';

const ON_KEY = 'world-tree.son';
const VOLUME_KEY = 'world-tree.volume';
/** Le temps que le son s'éteigne avant d'arrêter la carte son : l'arrêter net fait un claquement. */
const HUSH_MS = 400;

/**
 * Le son du lieu : coupé par défaut, et rien n'en est téléchargé avant qu'on le mette. Il ne se crée que dans un geste, sinon le navigateur
 * le refuse. Au retour d'un visiteur qui l'avait mis, il attend donc son premier geste.
 */
export function useSound() {
  const on = ref(false);
  const volume = ref(60);
  let context: AudioContext | null = null;
  let sound: Sound | null = null;
  let opening = false;
  let hush: ReturnType<typeof setTimeout> | undefined;

  function keep(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch { /* stockage bloqué : le choix vaut pour la visite */ }
  }

  function play(): void {
    clearTimeout(hush);
    // Dans le geste même, avant toute attente : Safari n'accepte rien d'autre.
    context ??= new AudioContext();
    void context.resume();
    if (sound) sound.setVolume(volume.value / 100);
    else if (!opening) void open(context);
  }

  async function open(into: AudioContext): Promise<void> {
    opening = true;
    try {
      const { createSound } = await import('~/sound/synth');
      sound = await createSound(into, on.value ? volume.value / 100 : 0);
    } catch (error) {
      console.warn('Son indisponible.', error);
      on.value = false;
    }
    opening = false;
  }

  function rest(): void {
    sound?.setVolume(0);
    hush = setTimeout(() => void context?.suspend(), HUSH_MS);
  }

  function toggleSound(): void {
    unhand();
    on.value = !on.value;
    keep(ON_KEY, on.value ? 'oui' : 'non');
    if (on.value) play();
    else rest();
  }

  function setVolume(percent: number): void {
    volume.value = percent;
    keep(VOLUME_KEY, String(percent));
    if (on.value) sound?.setVolume(percent / 100);
  }

  /** Un geste que le navigateur ne compte pas (Échap) laisse la carte son arrêtée : on attend le suivant. */
  async function firstGesture(): Promise<void> {
    if (!on.value) return;
    play();
    await context?.resume();
    if (context?.state === 'running') unhand();
  }
  function unhand(): void {
    removeEventListener('pointerup', firstGesture);
    removeEventListener('keydown', firstGesture);
  }

  function restoreSound(): void {
    try {
      const stored = Number(localStorage.getItem(VOLUME_KEY));
      if (stored >= 10 && stored <= 100) volume.value = stored;
      on.value = localStorage.getItem(ON_KEY) === 'oui';
    } catch { /* idem */ }
    if (!on.value) return;
    addEventListener('pointerup', firstGesture);
    addEventListener('keydown', firstGesture);
  }

  /** Onglet caché : silence. Au retour, il reprend où il en était. */
  function attend(): void {
    if (document.hidden) void context?.suspend();
    else if (on.value) void context?.resume();
  }

  onMounted(() => document.addEventListener('visibilitychange', attend));
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', attend);
    unhand();
    clearTimeout(hush);
    sound?.dispose();
    void context?.close();
  });

  return {
    on, volume, restoreSound, toggleSound, setVolume,
    /** L'instant du récit, ou `null` quand il s'arrête. */
    story: (time: number | null): void => sound?.story(time),
    chime: (category: Category): void => { if (on.value) sound?.chime(category); },
  };
}
