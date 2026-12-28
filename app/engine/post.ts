/**
 * Post-traitement du palier `high` : scène en HDR → halo sur ce qui dépasse 1 → une seule courbe de film.
 * Même courbe et même exposition que le rendu direct, donc changer de palier ne change pas les couleurs.
 */
import type { Camera, Scene, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** Seuil en lumière linéaire : la lune, la graine et les lucioles, jamais une surface éclairée. */
const THRESHOLD = 1;
const STRENGTH = 0.32;
const RADIUS = 0.55;

export interface Post {
  readonly composer: EffectComposer;
  dispose(): void;
}

export function createComposer(renderer: WebGLRenderer, scene: Scene, camera: Camera, target: WebGLRenderTarget, size: Vector2): Post {
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(size, STRENGTH, RADIUS, THRESHOLD));
  composer.addPass(new OutputPass());
  return {
    composer,
    dispose: () => {
      // `composer.dispose()` ne libère pas les passes ; le bloom à lui seul possède onze cibles de rendu.
      for (const pass of composer.passes) pass.dispose();
      composer.dispose();
    },
  };
}
