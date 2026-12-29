/**
 * Cartes d'écorce tirées d'un seul relief (`scripts/blender/build_bark.py`), calculées une fois par le GPU :
 * rouge et vert = pente, bleu = occlusion du sillon, alpha = hauteur. Des normales compressées avec perte se verraient en blocs.
 */
import {
  LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, OrthographicCamera, PlaneGeometry, RepeatWrapping, ShaderMaterial,
  WebGLRenderTarget, type Texture, type WebGLRenderer,
} from 'three';
import { loadTexture } from './pixels';

export async function loadBark(url: string): Promise<Texture> {
  const texture = await loadTexture(url);
  texture.colorSpace = NoColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

export function bakeBark(renderer: WebGLRenderer, relief: Texture, size: number): WebGLRenderTarget {
  const target = new WebGLRenderTarget(size, size, {
    wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter,
    anisotropy: Math.min(4, renderer.capabilities.getMaxAnisotropy()), depthBuffer: false,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { uRelief: { value: relief }, uStep: { value: 1 / size } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `uniform sampler2D uRelief; uniform float uStep; varying vec2 vAt;
float at(float x, float y) { return texture2D(uRelief, vAt + vec2(x, y) * uStep).r; }
void main() {
  float here = at(0.0, 0.0), wide = 0.0;
  vec2 slope = vec2(at(1.0, 0.0) - at(-1.0, 0.0), at(0.0, 1.0) - at(0.0, -1.0)) * 0.5
    + vec2(at(3.0, 0.0) - at(-3.0, 0.0), at(0.0, 3.0) - at(0.0, -3.0)) * 0.16;
  for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; wide += at(cos(a) * 11.0, sin(a) * 22.0) / 12.0; }
  gl_FragColor = vec4(clamp(slope * 2.2 + 0.5, 0.0, 1.0), clamp(1.0 - max(wide - here, 0.0) * 2.6, 0.0, 1.0), here);
}`,
  }));
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(quad, new OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(before);
  quad.geometry.dispose();
  quad.material.dispose();
  return target;
}
