/** Deux langues, mêmes identifiants : la version anglaise d'une page est la même adresse, précédée de `/en`. */
export type Lang = 'fr' | 'en';

export const langOf = (path: string): Lang => (/^\/en(\/|$)/.test(path) ? 'en' : 'fr');

/** L'adresse sans sa langue ni sa barre finale : `/en/fleur/x/` et `/fleur/x` sont la même page. */
export const bare = (path: string): string => (path.replace(/^\/en(?=\/|$)/, '').replace(/\/+$/, '') || '/');

/** Le CV, produit par `pnpm cv` à partir des mêmes textes que le site. */
export const cvOf = (lang: Lang): string => `/cv/CV-Andriamandroso-Tokiarivelo-${lang}.pdf`;

/** La même page dans cette langue. */
export function inLang(lang: Lang, path: string): string {
  const page = bare(path);
  if (lang === 'fr') return page;
  return page === '/' ? '/en' : `/en${page}`;
}
