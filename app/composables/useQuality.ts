import type { Tier } from '~/engine/quality';

const STORAGE_KEY = 'world-tree.qualite';

/** Le palier affiché, et celui que le visiteur a choisi (gardé dans le navigateur). */
export function useQuality() {
  const shown = useState<Tier | null>('palier', () => null);
  const chosen = useState<Tier | null>('palier-choisi', () => null);

  function restore(parse: (value: string | null) => Tier | null): Tier | null {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch { /* stockage bloqué : le choix vaut pour la visite */ }
    chosen.value = parse(new URLSearchParams(location.search).get('qualite')) ?? parse(stored);
    return chosen.value;
  }

  function choose(tier: Tier): void {
    chosen.value = tier;
    try {
      localStorage.setItem(STORAGE_KEY, tier);
    } catch { /* idem */ }
  }

  return { shown, chosen, restore, choose };
}
