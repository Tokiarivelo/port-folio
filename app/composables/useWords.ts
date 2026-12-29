import { bare, inLang, langOf, type Lang } from '~/data/lang';
import type { Category, Flower } from '~/data/portfolio';
import { french, type Words } from '~/data/ui';

/** Les mêmes mots pour tous les visiteurs : les garder hors du composant est sans risque. */
const english = shallowRef<Words | null>(null);

/** Va chercher l'anglais s'il le faut, avant d'ouvrir la page (middleware/words.global.ts). */
export async function loadWords(path: string): Promise<void> {
  if (langOf(path) === 'en' && !english.value) english.value = (await import('~/data/en')).english;
}

function speak(path: string) {
  const words = (langOf(path) === 'en' && english.value) || french;
  return {
    ...words,
    page: bare(path),
    /** L'adresse d'une page dans la langue affichée. */
    to: (page: string): string => inLang(words.lang, page),
    inLang: (lang: Lang): string => inLang(lang, path),
    flowerById: (id: string): Flower | undefined => words.flowers.find((flower) => flower.id === id),
    flowersOf: (category: Category): readonly Flower[] => words.flowers.filter((flower) => flower.category === category),
  };
}

/** Les mots de cette page. Une page ne change pas de langue : on en ouvre une autre. */
export const useWords = () => speak(useRoute().path);

/** Pour ce qui reste à l'écran d'une page à l'autre (le décor, l'en-tête) : les mots suivent l'adresse. */
export function useLiveWords() {
  const route = useRoute();
  return computed(() => speak(route.path));
}
