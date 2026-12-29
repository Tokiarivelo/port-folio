/**
 * Profondeur de champ de la plongée : la fleur est nette, le reste s'adoucit. Palier `high` seulement, et seulement face à une fleur :
 * vue d'ensemble, la passe est éteinte et ne coûte rien. La profondeur vient de l'image déjà dessinée, donc la scène n'est pas redessinée.
 * Le flou se calcule en demi-résolution (un quart des pixels), puis se mêle à l'image nette.
 */
import { HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget, type PerspectiveCamera, type Texture, type WebGLRenderer } from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

/** Rayon du flou le plus large, en part de la hauteur d'image : six pixels sur un écran de 900. Au-delà, on perd le lieu. */
const RADIUS = 0.007;
/** Demi-épaisseur nette autour de la fleur, en mètres. */
const SHARP = 0.9;
/** En demi-résolution, un relevé par pixel environ : moins, et une luciole floue se décompose en points. */
const TAPS = 24;

const VERTEX = 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BLUR_GLSL = /* glsl */ `uniform sampler2D tImage, tDepth, tSoft; uniform vec2 uStep, uRange; uniform float uFocus, uAmount; varying vec2 vAt;
float blurAt(vec2 at) {
  float far = uRange.x * uRange.y / (uRange.y - texture2D(tDepth, at).r * (uRange.y - uRange.x));
  return uAmount * clamp(max(abs(far - uFocus) - ${SHARP.toFixed(1)}, 0.0) / far * 1.15, 0.0, 1.0);
}`;

export class FocusPass extends Pass {
  private readonly uniforms = {
    tImage: { value: null as Texture | null }, tDepth: { value: null as Texture | null }, tSoft: { value: null as Texture | null },
    uStep: { value: new Vector2() }, uRange: { value: new Vector2() }, uFocus: { value: 5 }, uAmount: { value: 0 },
  };

  private readonly half = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });

  private readonly blur = new FullScreenQuad(new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: this.uniforms,
    vertexShader: VERTEX,
    fragmentShader: `${BLUR_GLSL}
void main() {
  vec3 sum = min(texture2D(tImage, vAt).rgb, 6.0);
  float blur = blurAt(vAt), total = 1.0;
  if (blur > 0.03) for (int i = 0; i < ${TAPS}; i++) {
    float r = sqrt((float(i) + 0.5) / ${TAPS.toFixed(1)}), a = float(i) * 2.39996;
    vec2 at = vAt + vec2(cos(a), sin(a)) * r * blur * uStep;
    // Un voisin net ne bave pas : la fleur garde son bord sur un fond flou.
    float weight = clamp(blurAt(at) / blur, 0.0, 1.0);
    sum += min(texture2D(tImage, at).rgb, 6.0) * weight; total += weight;
  }
  gl_FragColor = vec4(sum / total, 1.0);
}`,
  }));

  private readonly blend = new FullScreenQuad(new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: this.uniforms,
    vertexShader: VERTEX,
    fragmentShader: `${BLUR_GLSL}
void main() {
  vec4 here = texture2D(tImage, vAt);
  gl_FragColor = vec4(mix(here.rgb, texture2D(tSoft, vAt).rgb, smoothstep(0.03, 0.30, blurAt(vAt))), here.a);
}`,
  }));

  constructor(private readonly camera: PerspectiveCamera) {
    super();
    this.enabled = false;
    this.uniforms.tSoft.value = this.half.texture;
  }

  aim(distance: number, amount: number): void {
    this.enabled = amount > 0.02;
    this.uniforms.uFocus.value = distance;
    this.uniforms.uAmount.value = amount;
  }

  override setSize(width: number, height: number): void {
    this.uniforms.uStep.value.set((RADIUS * height) / width, RADIUS);
    this.half.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }

  override render(renderer: WebGLRenderer, writeBuffer: WebGLRenderTarget, readBuffer: WebGLRenderTarget): void {
    this.uniforms.tImage.value = readBuffer.texture;
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    this.uniforms.uRange.value.set(this.camera.near, this.camera.far);
    renderer.setRenderTarget(this.half);
    this.blur.render(renderer);
    renderer.setRenderTarget(writeBuffer);
    this.blend.render(renderer);
  }

  override dispose(): void {
    this.half.dispose();
    for (const quad of [this.blur, this.blend]) {
      quad.material.dispose();
      quad.dispose();
    }
  }
}
