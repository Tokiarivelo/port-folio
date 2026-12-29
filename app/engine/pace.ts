/**
 * Rendre la main à la page. Un long calcul d'un seul tenant fige les boutons : on le coupe en étapes, et le navigateur
 * répond aux doigts entre deux. Aucune étape ne devrait dépasser 50 ms sur un téléphone moyen.
 */
interface Scheduler { yield?(): Promise<void> }

/**
 * Laisse passer les événements en attente, puis reprend au plus vite, et au plus tard à l'image suivante : quand le dessin occupe toute
 * la machine, le navigateur affame le reste (mesuré : 2,5 s par pause). Onglet caché, plus d'image : l'autre voie suffit.
 */
export const breathe = (): Promise<void> => new Promise((done) => {
  const { scheduler } = globalThis as { scheduler?: Scheduler };
  if (scheduler?.yield) void scheduler.yield().then(done);
  else setTimeout(done, 0);
  requestAnimationFrame(() => done());
});

/** Durée d'une étape, en millisecondes, avant de rendre la main ; plus longue quand chaque pause coûte une image entière. */
const STEP_MS = 10;
const LONG_STEP_MS = 30;

/** Déroule un calcul écrit en étapes (`yield` là où l'on peut s'arrêter) sans jamais tenir la page plus de `LONG_STEP_MS`. */
export async function spread<T>(work: Generator<void, T>): Promise<T> {
  let since = performance.now();
  let step = STEP_MS;
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    const now = performance.now();
    if (now - since < step) continue;
    await breathe();
    since = performance.now();
    step = since - now > LONG_STEP_MS ? LONG_STEP_MS : STEP_MS;
  }
}

/** Le même calcul, d'une traite : pour les tests, ou quand rien d'autre n'attend. */
export function atOnce<T>(work: Generator<void, T>): T {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
