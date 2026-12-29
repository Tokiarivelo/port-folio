import { DEFAULT_LOOK, type LookId } from '~/engine/choices';

const LOOK_KEY = 'world-tree.version';
const STORY_KEY = 'world-tree.croissance';

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // stockage bloqué : le choix vaut pour la visite
  }
};
const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch { /* idem */ }
};

/** La version du décor choisie par le visiteur, et le fait qu'il a déjà vu l'arbre pousser. */
export function useDecor() {
  const look = useState<LookId>('version', () => DEFAULT_LOOK);

  function restoreLook(parse: (value: string | null) => LookId | null): LookId {
    look.value = parse(new URLSearchParams(location.search).get('version')) ?? parse(read(LOOK_KEY)) ?? DEFAULT_LOOK;
    return look.value;
  }

  function chooseLook(next: LookId): void {
    look.value = next;
    write(LOOK_KEY, next);
  }

  return { look, restoreLook, chooseLook, storySeen: () => read(STORY_KEY) !== null, markStorySeen: () => write(STORY_KEY, 'vue') };
}
