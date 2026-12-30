import type { Flower } from './portfolio';

/** Le résumé d'une expérience n'est qu'un lieu : on y ajoute ce qu'on y a fait. */
export const captionOf = ({ category, summary, details }: Flower): string => (category === 'experience' && details[0] ? `${summary}. ${details[0]}` : summary);

/** Lettres lues par seconde : l'allure des sous-titres pour adultes (15 à 17), prise vers le bas, car on regarde aussi la fleur. */
const LETTERS_PER_SECOND = 15.5;
/** Le temps que le cadre s'ouvre et que l'œil y arrive ; puis le moins qu'une légende reste. */
const SETTLE = 1.3;
const SHORTEST = 5;
/** Secondes à laisser une légende de tant de lettres à l'écran. */
const readingTime = (letters: number): number => Math.max(SHORTEST, SETTLE + letters / LETTERS_PER_SECOND);

/** Secondes que la légende d'une fleur reste à l'écran pendant le film. */
export const lastingOf = (flower: Flower): number => readingTime(flower.title.length + captionOf(flower).length);
