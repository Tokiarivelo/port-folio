const CHOSEN_KEY = 'world-tree.fleur';

/** Ce que le visiteur a déjà fait : la dernière fleur lue, pour l'y ramener, et s'il en a jamais choisi une. */
export function useVisitor() {
  const last = useState<string | null>('derniere-fleur', () => null);

  function hasChosen(): boolean {
    try {
      return localStorage.getItem(CHOSEN_KEY) !== null;
    } catch {
      return last.value !== null;
    }
  }

  function choose(id: string): void {
    last.value = id;
    try {
      localStorage.setItem(CHOSEN_KEY, 'oui');
    } catch { /* stockage bloqué : l'invitation reviendra à la prochaine visite */ }
  }

  return { last, hasChosen, choose };
}
