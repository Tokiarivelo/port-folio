/** Ce que le moteur sait de la page. Il ne la regarde jamais lui-même : il peut tourner dans un worker, où elle n'existe pas. */
export interface Viewport {
  /** Taille du décor, en pixels de page. */
  readonly width: number;
  readonly height: number;
  readonly ratio: number;
  readonly hidden: boolean;
  readonly coarsePointer: boolean;
}

export const viewportOf = (canvas: HTMLCanvasElement): Viewport => ({
  width: Math.max(1, canvas.clientWidth),
  height: Math.max(1, canvas.clientHeight),
  ratio: devicePixelRatio || 1,
  hidden: document.hidden,
  coarsePointer: matchMedia('(pointer: coarse)').matches,
});

/** Prévient à chaque changement de taille, et quand l'onglet se cache ou revient. Rend de quoi arrêter. */
export function watchViewport(canvas: HTMLCanvasElement, tell: (viewport: Viewport) => void): () => void {
  const say = (): void => tell(viewportOf(canvas));
  const observer = new ResizeObserver(say);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', say);
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', say);
  };
}
