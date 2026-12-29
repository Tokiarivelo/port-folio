/**
 * La noix : un cocon creux, fait de deux valves épaisses. Elle tombe, se fend du haut, s'ouvre en charnière sur sa base ; la plantule
 * sort d'entre les valves, qui se couchent ensuite de part et d'autre et rentrent dans la terre.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { ADDITIVE_OUTPUT_GLSL, MOON_DIR, NOISE_GLSL } from '../air';
import { groundHeight, WORLD_SEED } from '../island';
import { stream, uniform } from '../prng';
import { smooth, type StoryFrame } from '../timeline';
import { NOT_MIRRORED, type View } from './view';

const SEED_HEIGHT = 1.5;
export const SEED_AT = new Vector3(0, groundHeight(0, 0) + SEED_HEIGHT * 0.42, 0);

export interface SeedView extends View {
  /** Pose la noix, sa poussière et son halo pour cet instant du récit. */
  tell(frame: StoryFrame): void;
}

const DUST = 90;
const DUST_SECONDS = 3.2;
/** Épaisseur de la coque, en part de sa demi-hauteur. */
const THICK = 0.085;
/** Charnière des valves, sur l'axe, tout en bas. Le fond reste soudé : c'est la coupe d'où monte la tige. */
const HINGE = -0.9;
/** Angle de chaque valve, en radians : ouverte pour laisser passer la tige, puis couchée au sol. */
const AJAR = 0.46;
const FALLEN = 0.62;

/** Rayon de la coque à cette hauteur (-1 à 1) : une amande, plus large en bas. */
const girth = (y: number): number => 0.66 * Math.sqrt(Math.max(0, 1 - y * y)) * (1 - 0.17 * y - 0.05 * y * y);
/** Le bord ondule ; l'autre valve suit la même ligne, donc la noix fermée est étanche. */
const seamLine = (y: number): number => (0.020 * Math.sin(y * 9 + 0.6) + 0.010 * Math.sin(y * 23)) * (1 - y * y);

/** Attribut `shell` : sens de la valve (-1 ou 1), couche (0 dehors, 1 dedans), angle à la fente de devant. */
function shellGeometry(): BufferGeometry {
  const position: number[] = [];
  const shell: number[] = [];
  const index: number[] = [];
  const grid = (rows: number, columns: number, flip: boolean, at: (u: number, v: number) => readonly [number, number, number, number, number, number]): void => {
    const base = position.length / 3;
    for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= columns; i += 1) {
      const [x, y, z, ...rest] = at(i / columns, j / rows);
      position.push(x, y, z);
      shell.push(...rest);
    }
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < columns; i += 1) {
      const a = base + j * (columns + 1) + i;
      const [b, c] = flip ? [a + columns + 1, a + 1] : [a + 1, a + columns + 1];
      index.push(a, b, c, a + columns + 2, c, b);
    }
  };
  for (const sign of [-1, 1]) {
    /** `u` : de la fente de devant à celle de derrière ; `v` : du bas au sommet ; `depth` : 0 dehors, 1 dedans. */
    const skin = (u: number, v: number, depth: number): readonly [number, number, number, number, number, number] => {
      const y = -Math.cos(v * Math.PI);
      const side = u * Math.PI;
      const r = Math.max(0, girth(y) - THICK * depth * Math.sqrt(Math.max(0, 1 - y * y)));
      const edge = 1 - Math.min(1, Math.min(u, 1 - u) * 9);
      return [sign * Math.sin(side) * r + seamLine(y) * edge, y * (1 - 0.07 * depth), Math.cos(side) * r, sign, depth, Math.min(side, Math.PI - side)];
    };
    const right = sign > 0;
    grid(56, 30, !right, (u, v) => skin(u, v, 0));
    grid(36, 22, right, (u, v) => skin(u, v, 1));
    // La tranche, devant et derrière : c'est elle qui montre l'épaisseur.
    grid(56, 3, right, (u, v) => { const [x, y, z, ...rest] = skin(0, v, u); rest[2] = 0; return [x, y, z, ...rest]; });
    grid(56, 3, !right, (u, v) => { const [x, y, z, ...rest] = skin(1, v, u); rest[2] = 0; return [x, y, z, ...rest]; });
  }
  // L'amande, au fond : un dôme qui ne bouge pas. C'est d'elle que monte la tige, pas de la terre.
  grid(6, 28, true, (u, v) => [Math.sin(u * Math.PI * 2) * v * 0.45, -0.80 + 0.20 * Math.sqrt(Math.max(0, 1 - v * v)), Math.cos(u * Math.PI * 2) * v * 0.45, 0, 1, 1.5]);
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    .setAttribute('shell', new BufferAttribute(new Float32Array(shell), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // Aux deux pôles, les triangles sont plats et leur normale nulle : un seul pixel indéfini ferait une boule blanche dans le bloom.
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < normal.count; i += 1) if (Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) < 0.5) normal.setXYZ(i, 0, Math.sign(position[i * 3 + 1]!) || 1, 0);
  return geometry;
}

export function createSeed(): SeedView {
  const time = { value: 0 };
  const opening = { value: 0 };
  const ember = { value: 1 };
  /** L'amande : de combien elle remonte pour rester à fleur de terre pendant que les valves s'enfoncent, et ce qu'il en reste. */
  const kernel = { value: new Vector2(0, 1) };
  const material = new ShaderMaterial({
    uniforms: { uTime: time, uMoon: { value: MOON_DIR }, uOpen: opening, uEmber: ember, uKernel: kernel },
    vertexShader: `uniform float uOpen; uniform vec2 uKernel; attribute vec3 shell; varying vec3 vAt, vN, vWorld, vShell;
void main() {
  // Charnière à la base : la fente descend du sommet et s'arrête avant le fond, comme une cosse.
  float turn = -shell.x * uOpen * (smoothstep(-0.98, -0.45, position.y) + 0.14 * position.y);
  mat2 bend = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
  vec3 p = position, n = normal;
  p.xy = bend * (p.xy - vec2(0.0, ${HINGE.toFixed(2)})) + vec2(0.0, ${HINGE.toFixed(2)});
  n.xy = bend * n.xy;
  if (shell.x == 0.0) { p.xz *= uKernel.y; p.y = mix(-0.80, p.y, uKernel.y) + uKernel.x; }
  vAt = position; vShell = shell; vN = normalize(mat3(modelMatrix) * n);
  vec4 at = modelMatrix * vec4(p, 1.0); vWorld = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime, uOpen, uEmber; uniform vec3 uMoon; varying vec3 vAt, vN, vWorld, vShell;
void main() {
  vec3 view = normalize(cameraPosition - vWorld), n = vN / max(length(vN), 1e-3);
  float a = atan(vAt.x, vAt.z + 1e-5), side = max(vShell.z, 0.0), y = vAt.y, beat = 0.86 + 0.14 * sin(uTime * 1.25);
  float outside = 1.0 - smoothstep(0.0, 0.10, vShell.y), inside = smoothstep(0.90, 1.0, vShell.y);
  float grain = wtFbm(vec2(a * 5.0, y * 9.0)), fibre = wtNoise(vec2(a * 42.0, y * 5.0));
  // Les gravures ont un creux : la normale bascule de part et d'autre de chaque nervure.
  float phase = fract((y - side * 0.62) * 3.6) - 0.5, reach = smoothstep(1.75, 0.15, side) * smoothstep(0.98, 0.55, abs(y));
  n -= vec3(0.0, 1.0, 0.0) * phase * 9.0 * exp(-phase * phase * 160.0) * reach * outside;
  n /= max(length(n), 1e-3);
  float moon = max(dot(n, uMoon), 0.0);
  float rim = pow(max(1.0 - abs(dot(n, view)), 0.0), 3.0);
  vec3 halfway = normalize(uMoon + view);
  float low = smoothstep(0.7, -1.0, y); // la terre éclairée renvoie sa lumière d'en bas

  // Dehors : bois sombre et fibreux, gravures où l'or affleure.
  float w = min(fwidth(y), 0.04) + 0.004, front = smoothstep(-0.15, 0.15, vAt.z), seam = front * smoothstep(1.0, 0.90, abs(y));
  float line = smoothstep(0.050 + w * 2.0, 0.010, abs(phase)) * reach;
  vec3 husk = mix(vec3(0.085, 0.044, 0.016), vec3(0.330, 0.185, 0.066), grain) * (0.72 + 0.42 * fibre);
  vec3 c = husk * (vec3(0.13, 0.17, 0.24) + vec3(0.62, 0.78, 1.0) * moon * 1.5 + vec3(1.0, 0.60, 0.25) * (0.10 + 1.15 * low) * (0.55 + 0.45 * max(-n.y, 0.0)));
  c += vec3(0.62, 0.78, 1.0) * pow(max(dot(n, halfway), 0.0), 26.0) * 0.16 * fibre + rim * vec3(0.30, 0.42, 0.62) * 0.10;
  c += vec3(1.0, 0.48, 0.12) * line * (0.14 + 0.72 * front * exp(-side * 1.9)) * beat * uEmber;
  // Fermée, l'or passe par la fente ; ouverte, il n'en reste qu'un liseré.
  c += vec3(1.0, 0.62, 0.22) * seam * exp(-side * mix(15.0, 30.0, min(uOpen * 3.0, 1.0))) * mix(3.4, 0.7, min(uOpen * 3.0, 1.0)) * beat * uEmber;

  // Dedans : une nacre d'or, vive au fond, plus sombre vers le bord ; on y lit le creux.
  float deep = smoothstep(0.75, -0.85, y);
  float rib = 0.80 + 0.20 * smoothstep(0.10, 0.42, abs(fract(a * 3.2 + 0.4 * grain) - 0.5));
  vec3 pearl = vec3(1.0, 0.44, 0.08) * (0.06 + 2.1 * deep * deep) * rib * beat * uEmber + vec3(0.24, 0.13, 0.05) * (0.12 + 0.6 * moon);

  // La tranche : bois clair, frais.
  vec3 cut = vec3(0.56, 0.34, 0.14) * (0.22 + 0.9 * moon) * (0.7 + 0.5 * fibre) + vec3(1.0, 0.56, 0.18) * (0.22 + 1.1 * deep) * beat * uEmber;
  c = mix(mix(cut, c, outside), pearl, inside);
  gl_FragColor = vec4(min(c, vec3(4.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const seed = new Mesh(shellGeometry(), material);
  seed.frustumCulled = false;
  // Fente presque face au visiteur, décalée d'un rien : on voit le creux et l'épaisseur d'une valve.
  seed.rotation.set(0.05, 0.30, -0.04);

  // Halo additif : le même éclat sur tous les paliers, le bloom de « high » ne fait que l'adoucir.
  const halo = new Mesh(new PlaneGeometry(9, 9), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms: { uTime: time, uOpen: opening },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }',
    fragmentShader: `uniform float uTime, uOpen; varying vec2 vAt;
void main() {
  float r = length(vAt), edge = max(1.0 - r, 0.0);
  // Ouverte, la noix se voit elle-même : le cœur du halo s'efface pour ne pas la noyer.
  float g = exp(-r * 7.5) * mix(0.50, 0.16, min(uOpen * 2.5, 1.0)) + edge * edge * 0.055;
  gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * g * edge * (0.86 + 0.14 * sin(uTime * 1.25)), 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }));
  halo.renderOrder = 5;

  // Poussière d'or de l'impact : sa place se calcule depuis l'instant, rien ne s'accumule.
  const rng = stream(WORLD_SEED, 'poussiere');
  const throwing = new Float32Array(DUST * 3); // cap, élan, taille
  for (let i = 0; i < DUST; i += 1) throwing.set([rng() * 6.2832, rng() ** 1.4, uniform(rng, 0.5, 1.4)], i * 3);
  const since = { value: -1 };
  const dust = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(throwing, 3)), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uSince: since, uFrom: { value: SEED_AT }, uScale: { value: 1 } },
    vertexShader: `uniform float uSince, uScale; uniform vec3 uFrom; varying float vFade;
void main() {
  float t = max(uSince, 0.0), reach = (0.5 + 3.6 * position.y) * (1.0 - exp(-t * 2.6));
  float lift = (0.35 + 1.5 * (1.0 - position.y) * position.z) * (1.0 - exp(-t * 2.2)) - 0.10 * t * t;
  float swirl = position.x + 0.35 * t * (1.0 - position.y);
  vec4 view = viewMatrix * vec4(uFrom + vec3(cos(swirl) * reach, max(lift, 0.0) - 0.45, sin(swirl) * reach), 1.0);
  vFade = (1.0 - t / ${DUST_SECONDS.toFixed(1)}) * smoothstep(0.0, 0.12, t);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(uScale * 0.16 * position.z / -view.z, 1.5, 40.0);
}`,
    fragmentShader: `varying float vFade;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vec3(1.0, 0.60, 0.24) * pow(max(1.0 - r, 0.0), 2.0) * max(vFade, 0.0) * 0.75, 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }));
  dust.frustumCulled = false;
  dust.visible = false;
  dust.layers.set(NOT_MIRRORED);
  dust.onBeforeRender = (renderer, _scene, camera) => {
    dust.material.uniforms.uScale!.value = (renderer.getRenderTarget()?.height ?? renderer.domElement.height) * camera.projectionMatrix.elements[5]! * 0.5;
    dust.material.uniformsNeedUpdate = true;
  };

  return {
    object: new Group().add(seed, halo, dust),
    update: (now) => { time.value = now; },
    tell: ({ seedLift, squash, seed: reserve, sunk, crack, dust: seconds }) => {
      const spent = 1 - reserve;
      opening.value = AJAR * crack + FALLEN * smooth((spent - 0.2) / 0.7);
      ember.value = 1 - 0.7 * smooth(spent / 0.8);
      seed.visible = reserve > 0.01;
      halo.visible = seed.visible;
      const wide = 1 / Math.sqrt(1 - squash); // le volume ne change pas
      const size = SEED_HEIGHT * 0.5 * (1 - 0.22 * spent); // vidée, la coque sèche et se resserre
      kernel.value.set(sunk / size, 1 - smooth((spent - 0.25) / 0.45));
      seed.scale.set(wide, 1 - squash, wide).multiplyScalar(size);
      // Le bas de la noix reste posé, qu'elle s'écrase ou qu'elle sèche ; à la fin, la terre la couvre.
      const foot = SEED_AT.y - SEED_HEIGHT * 0.5 + seedLift - sunk;
      seed.position.set(SEED_AT.x, foot + size * (1 - Math.max(0, squash)), SEED_AT.z);
      halo.position.copy(seed.position);
      halo.scale.setScalar(Math.max(reserve, 0.01));
      since.value = seconds;
      dust.visible = seconds > 0 && seconds < DUST_SECONDS;
    },
    dispose: () => {
      for (const { geometry, material: surface } of [seed, halo, dust]) {
        geometry.dispose();
        surface.dispose();
      }
    },
  };
}
