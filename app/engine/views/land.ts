/** L'île, ses rochers, les pierres immergées, et trois plans de collines boisées qui pâlissent dans le ciel (parallaxe) : quatre appels de dessin. */
import {
  BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion,
  ShaderMaterial, Vector3, type Material,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HORIZON_GLSL, CALM, MOOD, MOON_DIR, NOISE, READ_NOISE_GLSL } from '../air';
import { groundHeight, shoreRadius, WORLD_SEED } from '../island';
import { fbm, noise2 } from '../noise';
import { stream, uniform } from '../prng';
import { SHALLOWS_GLSL, SHALLOWS_UNIFORMS } from '../shallows';
import { smooth } from '../timeline';
import { NOT_MIRRORED, type View } from './view';

const RINGS = 56;
const SPOKES = 144;
const ROCKS = 46;
const PEBBLES = 90;
const HILL_STEPS = 2600;
/** Distance, hauteur, part de ciel dans la couleur. */
const HILLS = [[190, 17, 0.42], [330, 44, 0.68], [620, 118, 0.86]] as const;

function islandGeometry(): BufferGeometry {
  const position = new Float32Array((RINGS + 1) * SPOKES * 3);
  const index: number[] = [];
  for (let ring = 0; ring <= RINGS; ring += 1) {
    for (let spoke = 0; spoke < SPOKES; spoke += 1) {
      const angle = (spoke / SPOKES) * Math.PI * 2;
      const r = (ring / RINGS) * shoreRadius(angle) * 1.35;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const at = ring * SPOKES + spoke;
      position.set([x, groundHeight(x, z), z], at * 3);
      if (ring < RINGS) {
        const next = ring * SPOKES + ((spoke + 1) % SPOKES);
        index.push(at, next, at + SPOKES, next, next + SPOKES, at + SPOKES);
      }
    }
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

type Ground = 'terre' | 'roche' | 'ruine';
/** À partir de quelle pente et de quelle tache la mousse prend. */
const MOSS: Readonly<Record<Ground, number>> = { terre: 0.40, roche: 0.68, ruine: 0.50 };

/**
 * La terre nue est presque noire et ses deux lumières rasent le sol : un creux tourné de quelques degrés tombait au noir, à bord franc.
 * Une vraie terre a un relief plus fin que le pixel, dont une part fait toujours face à la lumière : la coupure s'étale sur `SOFT` (sinus de l'angle).
 * On penche la normale, pas l'éclairement seul : le reflet rasant diviserait par zéro et brûlerait l'image.
 * Elle s'éteint pendant la pousse : vue de loin, au pied de l'arbre adulte, la terre doit rester une ombre sous les racines.
 */
const SOFT = 0.24;
const softAt = (growth: number): number => (SOFT * (1 - smooth((growth - 0.05) / 0.45))) ** 2;
const SOFT_LIGHT_GLSL = /* glsl */ `#include <lights_physical_pars_fragment>
uniform float uSoft;
void wtSoftDirect(const in IncidentLight light, const in vec3 at, const in vec3 n, const in vec3 eye, const in vec3 coat, const in PhysicalMaterial material, inout ReflectedLight lit) {
  float face = dot(n, light.direction);
  RE_Direct_Physical(light, at, normalize(n + light.direction * 0.5 * (sqrt(face * face + uSoft) - face)), eye, coat, material, lit);
}
#undef RE_Direct
#define RE_Direct wtSoftDirect`;

/**
 * Terre, pierre, ruine : un seul matériau éclairé, varié à trois tailles pour qu'aucune surface ne soit unie. Mousse, rive mouillée, fond immergé.
 * `haze` : part d'air de nuit devant l'objet, pour ce qui est loin derrière l'arbre. `soft` : voir `softAt`, pour la terre nue seulement.
 */
export function groundMaterial(kind: Ground, bare = false, haze = 0, soft = { value: 0 }): MeshStandardMaterial {
  const moss = MOSS[kind];
  const stone = kind !== 'terre';
  const ruin = kind === 'ruine';
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, SHALLOWS_UNIFORMS, { uNoise: NOISE, uCalm: CALM, uMood: MOOD, uMoon: { value: MOON_DIR }, uSoft: soft });
    shader.vertexShader = `varying vec3 vAt; varying vec3 vUp; varying float vFoot;${ruin ? ' attribute vec2 stone; varying vec2 vStone;' : ''}\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 wtAt = vec4(transformed, 1.0); vec3 wtUp = normal;
#ifdef USE_INSTANCING
wtAt = instanceMatrix * wtAt; wtUp = normalize(mat3(instanceMatrix) * normal);
#endif
vAt = (modelMatrix * wtAt).xyz; vUp = wtUp; vFoot = transformed.y;${ruin ? ' vStone = stone;' : ''}`);
    shader.fragmentShader = `varying vec3 vAt; varying vec3 vUp; varying float vFoot;${ruin ? ' varying vec2 vStone;' : ''}\n${READ_NOISE_GLSL}${SHALLOWS_GLSL}${haze ? HORIZON_GLSL.replace('uniform float uMood, uCalm;', 'uniform float uMood; uniform vec3 uMoon;') : ''}\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `
${ruin ? 'if (distance(vAt, cameraPosition) < 1.5 + 2.5 * wtHash(gl_FragCoord.xy)) discard; // la caméra la traverse sans montrer son creux\n' : ''}vec2 wtP = vAt.xz + vAt.y * 0.7;
float wtPixel = length(fwidth(wtP)); // chaque taille de grain s'efface avant d'être plus fine qu'un pixel
float wtNear = 1.0 - smoothstep(0.03, 0.16, wtPixel);
float wtLarge = wtFbm(wtP * 0.45), wtFine = mix(0.47, wtFbm(wtP * 5.5), wtNear), wtGrain = mix(0.5, wtNoise(wtP * 38.0), 1.0 - smoothstep(0.004, 0.018, wtPixel));
vec3 wtSoil = mix(vec3(0.030, 0.023, 0.018), vec3(0.082, 0.062, 0.046), wtFine);
vec3 wtRock = mix(vec3(0.075, 0.080, 0.088), vec3(0.190, 0.195, 0.200), wtFine);
vec3 wtMoss = mix(vec3(0.014, 0.036, 0.016), vec3(0.052, 0.098, 0.030), wtFine) * (0.7 + 0.6 * wtGrain);
float wtGreen = smoothstep(${moss.toFixed(2)}, ${(moss + 0.28).toFixed(2)}, vUp.y * 0.62 + wtLarge * 0.62) * smoothstep(0.08, 0.5, vAt.y - uLake)${bare ? ' * 0.0' : ''};
float wtWet = 1.0 - smoothstep(0.04, 0.34 + 0.2 * wtLarge, vAt.y - uLake);
${bare ? 'wtSoil *= vec3(0.20, 0.12, 0.08);' : ''}
${ruin ? 'wtRock *= (0.72 + 0.56 * vStone.y) * mix(vec3(1.0), vec3(1.16, 1.0, 0.82), step(0.6, vStone.y)); // chaque pierre a sa teinte' : ''}
diffuseColor.rgb = mix(${stone ? 'wtRock' : 'wtSoil'}, wtMoss, wtGreen) * (1.0 - 0.5 * wtWet) * mix(0.42, 1.0, smoothstep(0.7, 2.6, length(vAt.xz)))${ruin ? ' * mix(0.30, 1.0, smoothstep(0.2, 0.95, vStone.x))' : stone ? ' * mix(0.35, 1.0, smoothstep(-0.35, 0.25, vFoot))' : ''};`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor - 0.12 * wtFine, ${bare ? '0.92' : '0.62'}, wtWet);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec2 wtTilt = wtSlope(wtP * 1.6).xy * 0.16 + wtSlope(wtP * 5.5 + 7.0).xy * 0.17 * wtNear;
// Au début du récit, l'œil est à deux mètres de la terre nue.
${bare ? 'wtTilt += wtSlope(wtP * 17.0 + 3.0).xy * 0.13 * (1.0 - smoothstep(0.007, 0.030, wtPixel));' : ''}
wtTilt *= 1.0 - 0.8 * wtWet; // la rive mouillée est lissée par l'eau : sans ça, la lune y dessine des stries
normal = normalize((viewMatrix * vec4(normalize(normalize(vUp) - vec3(wtTilt.x, 0.0, wtTilt.y)), 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * wtCaustics(vAt, 0.35 + 0.65 * vUp.y) * ${bare ? '30.0' : '7.0'};`)
      .replace('#include <opaque_fragment>', `outgoingLight *= wtDrown(vAt);
${haze ? `outgoingLight = mix(outgoingLight, wtHorizon(normalize(vAt - cameraPosition), 0.05), ${haze.toFixed(2)} * smoothstep(14.0, 44.0, distance(vAt, cameraPosition)) * (0.55 + 0.45 * exp(-max(vAt.y - uLake, 0.0) * 0.45)));` : ''}
#include <opaque_fragment>`);
    if (bare) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_pars_fragment>', SOFT_LIGHT_GLSL);
  };
  material.customProgramCacheKey = () => `wt-sol-${kind}-${bare}-${haze}`;
  return material;
}

function rocks(): InstancedMesh {
  // Sommets soudés, sinon chaque facette garde sa propre normale et le rocher fait « low poly ».
  const facets = new IcosahedronGeometry(1, 3);
  facets.deleteAttribute('normal');
  facets.deleteAttribute('uv');
  const geometry = mergeVertices(facets);
  facets.dispose();
  const position = geometry.getAttribute('position') as BufferAttribute;
  const point = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i);
    // Trois plans de bruit croisés : aucune direction ne domine, donc pas de côtes de melon.
    const bump = 0.5 + 0.35 * (fbm(point.x * 1.5 + 9, point.y * 1.5 + 9, 31, 3) + fbm(point.y * 1.5 + 30, point.z * 1.5 + 9, 32, 3) + fbm(point.z * 1.5 + 9, point.x * 1.5 + 50, 33, 3));
    position.setXYZ(i, point.x * bump, point.y * bump * 0.72, point.z * bump);
  }
  geometry.computeVertexNormals();
  const mesh = new InstancedMesh(geometry, groundMaterial('roche'), ROCKS);
  const rng = stream(WORLD_SEED, 'rochers');
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  for (let i = 0; i < ROCKS; i += 1) {
    const angle = rng() * Math.PI * 2;
    const r = shoreRadius(angle) * uniform(rng, 0.8, 1.1);
    const size = 0.18 + 0.95 * rng() ** 2.6;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    point.set(x, groundHeight(x, z) + size * 0.12, z);
    matrix.compose(point, turn.setFromAxisAngle(up, rng() * 6.28), new Vector3(size, size * uniform(rng, 0.7, 1.15), size * uniform(rng, 0.75, 1.2)));
    mesh.setMatrixAt(i, matrix);
  }
  return mesh;
}

/** Galets et pierres plates du bord, sous l'eau : ce sur quoi courent les caustiques. */
function pebbles(lake: number): InstancedMesh {
  const facets = new IcosahedronGeometry(1, 1);
  facets.deleteAttribute('normal');
  facets.deleteAttribute('uv');
  const geometry = mergeVertices(facets);
  facets.dispose();
  const position = geometry.getAttribute('position') as BufferAttribute;
  const point = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i);
    const bump = 0.72 + 0.5 * fbm(point.x * 1.3 + point.y + 9, point.z * 1.3 - point.y + 9, 34, 2);
    position.setXYZ(i, point.x * bump, point.y * bump * 0.5, point.z * bump);
  }
  geometry.computeVertexNormals();
  const mesh = new InstancedMesh(geometry, groundMaterial('roche'), PEBBLES);
  const rng = stream(WORLD_SEED, 'galets');
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  let placed = 0;
  for (let tries = 0; placed < PEBBLES && tries < PEBBLES * 60; tries += 1) {
    const angle = rng() * Math.PI * 2;
    const r = shoreRadius(angle) * uniform(rng, 0.45, 1.2);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = groundHeight(x, z);
    if (y > lake - 0.12 || y < lake - 1.0) continue;
    const size = 0.10 + 0.42 * rng() ** 2;
    matrix.compose(point.set(x, y + size * 0.1, z), turn.setFromAxisAngle(up, rng() * 6.28), new Vector3(size, size, size * uniform(rng, 0.7, 1.25)));
    mesh.setMatrixAt(placed, matrix);
    placed += 1;
  }
  mesh.count = placed;
  mesh.layers.set(NOT_MIRRORED);
  return mesh;
}

function hills(): Mesh<BufferGeometry, ShaderMaterial> {
  const position: number[] = [];
  const look: number[] = []; // hauteur relative, part de ciel
  const index: number[] = [];
  HILLS.forEach(([distance, height, haze], layer) => {
    for (let i = 0; i <= HILL_STEPS; i += 1) {
      const angle = (i / HILL_STEPS) * Math.PI * 2;
      const cx = Math.cos(angle) * 3.1;
      const cz = Math.sin(angle) * 3.1;
      const mass = fbm(cx + layer * 11 + 20, cz + 20, WORLD_SEED + layer, 5);
      // Des cimes serrées et inégales : une lisière, pas une scie.
      const trees = (0.35 + 0.65 * noise2(i * 0.21, layer * 7, 9)) * (0.4 + 0.6 * noise2(i * 0.83, layer * 7, 5)) * (layer === 2 ? 2 : 3.4);
      const top = height * Math.max(0.12, mass * 2 - 0.55) + trees;
      const base = position.length / 3;
      position.push(Math.cos(angle) * distance, -2, Math.sin(angle) * distance, Math.cos(angle) * distance, top, Math.sin(angle) * distance);
      look.push(0, haze, top / height, haze);
      if (i < HILL_STEPS) index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  });
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    .setAttribute('look', new BufferAttribute(new Float32Array(look), 2));
  geometry.setIndex(index);
  return new Mesh(geometry, new ShaderMaterial({
    side: 2,
    uniforms: { uNoise: NOISE, uMoon: { value: MOON_DIR }, uMood: MOOD, uCalm: CALM },
    vertexShader: 'attribute vec2 look; varying vec2 vLook; varying vec3 vAt; void main() { vLook = look; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${READ_NOISE_GLSL}
uniform vec3 uMoon; varying vec2 vLook; varying vec3 vAt;
${HORIZON_GLSL}
void main() {
  vec3 d = normalize(vAt);
  vec3 air = wtHorizon(d, 0.05);
  float angle = atan(d.z, d.x);
  // Coordonnées en mètres dans les deux sens : un bruit étiré dessinerait des rayures verticales.
  vec2 at = vec2(angle * length(vAt.xz), vAt.y);
  float wood = wtFbm(at * 0.30);
  vec3 land = vec3(0.0035, 0.0070, 0.0085) * (0.5 + wood);
  // La brume monte du lac : le pied des collines se dissout, la crête reste nette.
  float mist = exp(-max(vAt.y, 0.0) / (3.0 + 26.0 * vLook.y * vLook.y)) * (0.55 + 0.4 * wtFbm(at * vec2(0.012, 0.05)));
  gl_FragColor = vec4(mix(land, air, clamp(vLook.y + mist * (1.0 - vLook.y), 0.0, 0.97)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
}

export interface LandView extends View {
  grow(value: number): void;
}

export function createLand(calm: boolean, lake: number): LandView {
  const soft = { value: softAt(0) };
  const island = new Mesh(islandGeometry(), groundMaterial('terre', calm, 0, soft));
  island.receiveShadow = true;
  const stones = rocks();
  stones.receiveShadow = true;
  const drowned = pebbles(lake);
  const range = hills();
  range.frustumCulled = false;
  // Nuit calme : l'eau va jusqu'à l'horizon.
  range.visible = stones.visible = !calm;
  return {
    object: new Group().add(island, stones, drowned, range),
    grow: (value) => { soft.value = softAt(value); },
    dispose: () => {
      for (const part of [island, stones, drowned, range] as Mesh<BufferGeometry, Material>[]) {
        part.geometry.dispose();
        part.material.dispose();
      }
      stones.dispose();
      drowned.dispose();
    },
  };
}

