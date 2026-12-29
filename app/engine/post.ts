/**
 * Post-traitement du palier `high` : scène en HDR → flou de la plongée → halo sur ce qui dépasse 1 → étalonnage et courbe (`film.ts`).
 * Même courbe et même exposition que le rendu direct, donc changer de palier ne change pas les couleurs.
 */
import type { PerspectiveCamera, Scene, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FocusPass } from './focus';

/** Seuil en lumière linéaire : la lune, la graine et les lucioles, jamais une surface éclairée. */
const THRESHOLD = 1;
const STRENGTH = 0.32;
const RADIUS = 0.55;

export interface Post {
  readonly composer: EffectComposer;
  /** Distance de la fleur regardée, et force du flou de 0 à 1. */
  aim(distance: number, amount: number): void;
  dispose(): void;
}

export function createComposer(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, target: WebGLRenderTarget, size: Vector2): Post {
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const focus = new FocusPass(camera);
  composer.addPass(focus);
  composer.addPass(new UnrealBloomPass(size, STRENGTH, RADIUS, THRESHOLD));
  composer.addPass(new OutputPass());
  return {
    composer,
    aim: (distance, amount) => focus.aim(distance, amount),
    dispose: () => {
      // `composer.dispose()` ne libère pas les passes ; le bloom à lui seul possède onze cibles de rendu.
      for (const pass of composer.passes) pass.dispose();
      composer.dispose();
    },
  };
}
