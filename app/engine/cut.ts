/**
 * Le fondu entre deux plans : la dernière image du plan d'avant reste par-dessus le nouveau, se brouille et s'efface.
 * Une seule scène est dessinée à la fois. La copie n'existe que le temps du fondu.
 */
import { FramebufferTexture, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RGBFormat, ShaderMaterial, Vector2, type WebGLRenderer } from 'three';

export interface Cut {
  /** Garde l'image qui vient d'être dessinée. */
  keep(renderer: WebGLRenderer): void;
  /** La pose sur l'image du moment ; `share` : ce qu'il en reste, de 1 à 0. */
  lay(renderer: WebGLRenderer, share: number): void;
  /** Rend la mémoire de la copie. */
  drop(): void;
  compile(renderer: WebGLRenderer): void;
  dispose(): void;
}

export function createCut(): Cut {
  const uniforms = { tKept: { value: null as FramebufferTexture | null }, uShare: { value: 0 }, uWide: { value: 1 } };
  const material = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // Une mise au point qui se perd : douze relevés sur un disque qui s'élargit. L'image est déjà étalonnée, on n'y touche plus.
    fragmentShader: /* glsl */ `uniform sampler2D tKept; uniform float uShare, uWide; varying vec2 vAt;
void main() {
  float lost = 1.0 - uShare; vec3 sum = texture2D(tKept, vAt).rgb; float total = 1.0;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + 0.5) / 12.0) * lost * 0.035, a = float(i) * 2.39996;
    vec3 c = texture2D(tKept, vAt + vec2(cos(a) / uWide, sin(a)) * r).rgb;
    float weight = 0.4 + 3.0 * max(c.r, max(c.g, c.b)); // une lumière floue reste une pastille claire
    sum += c * weight; total += weight;
  }
  gl_FragColor = vec4(sum / total, uShare);
}`,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const camera = new OrthographicCamera();
  const size = new Vector2();
  const drop = (): void => {
    uniforms.tKept.value?.dispose();
    uniforms.tKept.value = null;
  };
  return {
    keep: (renderer) => {
      drop();
      renderer.getDrawingBufferSize(size);
      const kept = new FramebufferTexture(size.x, size.y);
      kept.format = RGBFormat; // la toile est opaque : copier vers une texture avec opacité échouerait
      kept.internalFormat = 'RGB8';
      kept.minFilter = kept.magFilter = LinearFilter;
      uniforms.tKept.value = kept;
      uniforms.uWide.value = size.x / size.y;
      renderer.copyFramebufferToTexture(kept);
    },
    lay: (renderer, share) => {
      if (!uniforms.tKept.value) return;
      uniforms.uShare.value = share;
      renderer.autoClear = false;
      renderer.render(quad, camera);
      renderer.autoClear = true;
    },
    drop,
    compile: (renderer) => { renderer.compile(quad, camera); },
    dispose: () => {
      drop();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
