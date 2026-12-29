// La page d'écoute : le même code que le site, avec des réglages en plus pour doser l'ambiance à l'oreille.
import { categories, type Category } from '../../app/data/portfolio';
import { bloomAt, FILM_AT, FINALE_AT, STORY_END } from '../../app/engine/timeline';
import { createSound, type Part, type Sound } from '../../app/sound/synth';

const STAGES: readonly (readonly [number, string])[] = [
  [0, 'La noix tombe'], [2, 'Elle touche la terre'], [2.5, 'Elle se fend'], [4, 'La plantule sort'], [6, 'Les premières feuilles'], [9, 'Le jeune arbre'],
  [FILM_AT, 'La première branche file'], [bloomAt(0), 'Sa fleur s’ouvre'], [FILM_AT + 7, 'Une branche après l’autre'], [FINALE_AT, 'Les autres fleurs s’ouvrent'], [STORY_END, 'L’arbre est grand'],
];
const DEFAULTS = { volume: 60, water: 100, wind: 100, insects: 100 };
const PARTS: readonly Part[] = ['water', 'wind', 'insects'];
const KEY = 'ecoute-du-son';
const at = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

let levels = { ...DEFAULTS };
try {
  levels = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<typeof DEFAULTS> };
} catch { /* stockage bloqué : les réglages valent pour la visite */ }

let context: AudioContext | null = null;
let sound: Sound | null = null;
let opening: Promise<Sound> | null = null;
let ambient = false;
let time = 0;
let playing = false;
let before = 0;

/** Le son ne se crée qu'au premier geste ; les navigateurs refusent tout le reste. */
async function wake(): Promise<Sound> {
  context ??= new AudioContext();
  void context.resume();
  opening ??= createSound(context, levels.volume / 100).then((made) => {
    for (const part of PARTS) made.parts[part].value = 0;
    return sound = made;
  });
  return opening;
}

function dose(): void {
  if (!sound || !context) return;
  sound.setVolume(levels.volume / 100);
  for (const part of PARTS) sound.parts[part].setTargetAtTime(ambient ? levels[part] / 100 : 0, context.currentTime, 0.25);
}

function show(): void {
  for (const id of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    at<HTMLInputElement>(id).value = String(levels[id]);
    at(`${id}-dit`).textContent = `${levels[id]} %`;
  }
  at('bilan').textContent = `Volume ${levels.volume} %, eau ${levels.water} %, vent ${levels.wind} %, insectes ${levels.insects} %`;
  at('ambiance').textContent = ambient ? 'Couper l’ambiance' : 'Écouter l’ambiance';
  at('ambiance').setAttribute('aria-pressed', String(ambient));
}

function showTime(): void {
  at<HTMLInputElement>('recit').value = String(time);
  at('etape').textContent = STAGES.findLast(([from]) => time >= from)![1];
  at('temps').textContent = `${time.toFixed(1).replace('.', ',')} s sur ${STORY_END}`;
  at('jouer').textContent = playing ? 'Pause' : time > 0 && time < STORY_END ? 'Reprendre' : 'Faire pousser l’arbre';
  document.body.style.setProperty('--pousse', String(Math.max(0, Math.min(1, (time - FINALE_AT) / 4))));
}

function tick(now: number): void {
  if (!playing) return;
  time = Math.min(STORY_END, time + Math.min(0.1, (now - before) / 1000));
  before = now;
  sound?.story(time);
  if (time >= STORY_END) stop();
  else requestAnimationFrame(tick);
  showTime();
}
function stop(): void {
  playing = false;
  sound?.story(null);
}

at('ambiance').onclick = async () => {
  ambient = !ambient;
  show();
  await wake();
  dose();
  show();
};
for (const id of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
  at(id).oninput = (event) => {
    levels[id] = Number((event.target as HTMLInputElement).value);
    try {
      localStorage.setItem(KEY, JSON.stringify(levels));
    } catch { /* idem */ }
    dose();
    show();
  };
}
for (const [id, { label, color }] of Object.entries(categories)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.style.setProperty('--teinte', color);
  button.append(document.createElement('i'), label);
  button.onclick = () => {
    void wake().then((made) => made.chime(id as Category));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) button.firstElementChild!.animate([{ scale: 1.5, opacity: 1 }, { scale: 1, opacity: 0.85 }], { duration: 900, easing: 'ease-out' });
  };
  at('fleurs').append(button);
}
at('jouer').onclick = async () => {
  if (playing) stop();
  else {
    await wake();
    if (time >= STORY_END) time = 0;
    playing = true;
    before = performance.now();
    requestAnimationFrame(tick);
  }
  showTime();
};
at('passer').onclick = () => {
  stop();
  time = STORY_END;
  showTime();
};
at('recit').oninput = (event) => {
  time = Number((event.target as HTMLInputElement).value);
  if (playing) sound?.story(time); // un saut : seuls les bruits qui durent changent
  showTime();
};
at('copier').onclick = async () => {
  try {
    await navigator.clipboard.writeText(at('bilan').textContent!);
    at('copier').textContent = 'Copié';
  } catch {
    at('copier').textContent = 'Copie refusée : recopiez la ligne';
  }
  setTimeout(() => { at('copier').textContent = 'Copier ce réglage'; }, 2500);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stop();
    void context?.suspend();
  } else void context?.resume();
  showTime();
});
show();
showTime();
