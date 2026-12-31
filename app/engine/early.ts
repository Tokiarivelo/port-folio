/**
 * Les fichiers du décor partent en même temps que le moteur, au lieu d'attendre qu'il soit arrivé et lancé : un aller-retour de gagné.
 * Sans three : le worker s'en sert avant de l'avoir.
 */
import type { LookId } from './choices';

/** Le modèle de chaque version, dans `treesUrl`. */
export const TREES: Readonly<Record<LookId, string>> = { cosmos: 'arbre.glb', canopee: 'canopee.glb', glycine: 'glycine.glb', bonsai: 'bonsai.glb', lucioles: 'lucioles.glb' };

const asked = new Map<string, Promise<Response>>();

export function askEarly(urls: readonly string[]): void {
  for (const url of urls) {
    const answer = fetch(url);
    answer.catch(() => {}); // l'échec se dira à qui prendra le fichier
    asked.set(url, answer);
  }
}

/** Le fichier demandé d'avance s'il l'a été, une fois ; sinon, on le demande. */
export async function take(url: string): Promise<Response> {
  const early = asked.get(url);
  asked.delete(url);
  const answer = await (early ?? fetch(url));
  if (!answer.ok) throw new Error(`${url} : ${answer.status}`);
  return answer;
}
