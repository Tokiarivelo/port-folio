/**
 * Post-traitement du palier `high` : scène en HDR → flou de la plongée → halo sur ce qui dépasse 1 → étalonnage et courbe (`film.ts`).
 * Même courbe et même exposition que le rendu direct, donc changer de palier ne change pas les couleurs.
 */
import { DepthTexture, Vector2, WebGLRenderTarget, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { brightFormat } from './air';
import { FocusPass } from './focus';

/** Seuil en lumière linéaire : la lune, la graine et les lucioles, jamais une surface éclairée. */
const THRESHOLD = 1;
const STRENGTH = 0.32;
const RADIUS = 0.55;

export interface Post {
  readonly composer: EffectComposer;
  /** Où la scène est dessinée : les shaders se compilent pour cette sortie. */
  readonly drawn: WebGLRenderTarget;
  render(): void;
  /** Distance de la fleur regardée, et force du flou de 0 à 1. */
  aim(distance: number, amount: number): void;
  dispose(): void;
}

/** `effects` : flou de profondeur et bloom ; sans eux, il ne reste que l'anticrénelage que l'écran n'a pas (voir `sharpScreen`, host.ts). */
export function createComposer(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, effects: boolean): Post {
  // La scène se dessine dans `readBuffer` : seul lui a besoin de plusieurs échantillons et de la profondeur. Une copie conforme coûterait 48 octets par pixel.
  const target = new WebGLRenderTarget(1, 1, { ...brightFormat(renderer), depthBuffer: false });
  const composer = new EffectComposer(renderer, target);
  const drawn = composer.renderTarget2;
  drawn.samples = 4;
  drawn.depthBuffer = true;
  if (effects) drawn.depthTexture = new DepthTexture(1, 1);
  composer.addPass(new RenderPass(scene, camera));
  const focus = effects ? new FocusPass(camera) : null;
  if (focus) {
    composer.addPass(focus);
    composer.addPass(new UnrealBloomPass(new Vector2(1, 1), STRENGTH, RADIUS, THRESHOLD));
  }
  composer.addPass(new OutputPass());
  return {
    composer,
    drawn,
    render: () => {
      // Les passes échangent les deux tampons, et une image sur deux partirait du mauvais.
      composer.readBuffer = drawn;
      composer.writeBuffer = target;
      composer.render();
    },
    aim: (distance, amount) => focus?.aim(distance, amount),
    dispose: () => {
      // `composer.dispose()` ne libère pas les passes ; le bloom à lui seul possède onze cibles de rendu.
      for (const pass of composer.passes) pass.dispose();
      composer.dispose();
    },
  };
}
