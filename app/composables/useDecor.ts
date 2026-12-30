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
  /** Un choix du visiteur, ou d'un lien partagé ; sinon, l'arbre par défaut, que l'adresse n'a pas à dire. */
  const lookChosen = useState('version-choisie', () => false);

  function restoreLook(parse: (value: string | null) => LookId | null): LookId {
    const wanted = parse(new URLSearchParams(location.search).get('version')) ?? parse(read(LOOK_KEY));
    lookChosen.value = wanted !== null;
    look.value = wanted ?? DEFAULT_LOOK;
    return look.value;
  }

  function chooseLook(next: LookId): void {
    look.value = next;
    lookChosen.value = true;
    write(LOOK_KEY, next);
  }

  return { look, lookChosen, restoreLook, chooseLook, storySeen: () => read(STORY_KEY) !== null, markStorySeen: () => write(STORY_KEY, 'vue') };
}
