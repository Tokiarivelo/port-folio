/** Dôme (la cubemap), étoiles et lune : trois appels de dessin. */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, SphereGeometry,
  Vector3, type CubeTexture, type Texture,
} from 'three';
import { ADDITIVE_OUTPUT_GLSL, MOON_DIR, NOISE_GLSL } from '../air';
import { stream, uniform } from '../prng';
import type { View } from './view';

const RADIUS = 1400;
const STARS = 2600;

function starGeometry(seed: number): BufferGeometry {
  const rng = stream(seed, 'etoiles');
  const position = new Float32Array(STARS * 3);
  const look = new Float32Array(STARS * 3); // taille, phase, chaleur
  for (let i = 0; i < STARS; i += 1) {
    const y = uniform(rng, 0.03, 1);
    const angle = rng() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    position.set([Math.cos(angle) * flat * RADIUS, y * RADIUS, Math.sin(angle) * flat * RADIUS], i * 3);
    look.set([0.7 + 2.3 * rng() ** 6, rng() * 6.28, rng()], i * 3);
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(position, 3)).setAttribute('look', new BufferAttribute(look, 3));
}

export function createSky(sky: CubeTexture, clouds: Texture, seed: number, calm: boolean): View {
  const time = { value: 0 };
  const dome = new Mesh(
    new SphereGeometry(RADIUS * 1.1, 32, 16),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: { uSky: { value: sky } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${NOISE_GLSL}
uniform samplerCube uSky; varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir); d.y = max(d.y, 0.002);
  gl_FragColor = vec4(textureCube(uSky, d).rgb, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  dome.renderOrder = 10; // le dernier des opaques : il ne peint que ce que rien ne cache

  const stars = new Points(
    starGeometry(seed),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTime: time, uMoon: { value: MOON_DIR }, uClouds: { value: clouds }, uDim: { value: calm ? 0.32 : 1 } },
      vertexShader: `uniform float uTime, uDim; uniform vec3 uMoon; uniform sampler2D uClouds; attribute vec3 look; varying vec3 vColor;
void main() {
  vec3 d = normalize(position);
  float a = atan(d.z, d.x) - atan(uMoon.z, uMoon.x);
  float cover = textureLod(uClouds, vec2(a / 6.2831853 - 0.25, pow(d.y, 0.6)), 0.0).b;
  float seen = (1.0 - smoothstep(0.05, 0.5, cover)) * smoothstep(0.02, 0.25, d.y) * (1.0 - smoothstep(0.95, 0.995, dot(d, uMoon)));
  float twinkle = 0.75 + 0.25 * sin(uTime * (0.8 + look.y * 0.4) + look.y * 9.0);
  vColor = mix(vec3(1.0, 0.86, 0.72), vec3(0.72, 0.84, 1.0), look.z) * seen * twinkle * (0.26 + 0.30 * look.x) * uDim;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = look.x * 1.7;
}`,
      fragmentShader: `varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor * smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)), 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
    }),
  );
  stars.renderOrder = -9;
  stars.frustumCulled = false;

  const moon = new Mesh(
    new PlaneGeometry(118, 118),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {},
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${NOISE_GLSL} varying vec2 vAt;
void main() {
  float r = length(vAt), edge = fwidth(r) * 1.5;
  float seas = smoothstep(0.36, 0.64, wtFbm(vAt * 1.9 + 4.3)), pits = wtFbm(vAt * 9.0);
  float limb = 0.62 + 0.38 * sqrt(max(1.0 - r * r, 0.0));
  vec3 c = mix(vec3(0.96, 1.01, 1.06), vec3(0.38, 0.48, 0.62), seas * 0.85) * (0.80 + 0.36 * pits) * limb;
  gl_FragColor = vec4(c, 1.0 - smoothstep(0.97 - edge, 0.97, r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  moon.position.copy(MOON_DIR).multiplyScalar(RADIUS);
  moon.lookAt(new Vector3());
  moon.renderOrder = -8;
  moon.visible = !calm;

  const object = new Group().add(dome, stars, moon);
  return {
    object,
    update: (now) => { time.value = now; },
    dispose: () => {
      for (const part of [dome, stars, moon]) {
        part.geometry.dispose();
        part.material.dispose();
      }
    },
  };
}
