/** Le son du lieu, fabriqué par le navigateur. Il se joue dans la page : un worker n'a pas de haut-parleur. */
import type { Category } from '../data/portfolio';
import { breathe } from '../engine/pace';
import { stream } from '../engine/prng';
import { creaks, cricket, drops, LOW_RATE, noise, RATE, rustling } from './loops';
import { bedAt, cuesBetween, NOTES, type Cue } from './score';

export type Part = 'water' | 'wind' | 'insects';

export interface Sound {
  /** De 0 à 1. */
  setVolume(volume: number): void;
  /** L'instant du récit, ou `null` quand il s'arrête : pause, « Passer », arbre adulte. */
  story(time: number | null): void;
  chime(category: Category): void;
  dispose(): void;
  /** Dosage de l'ambiance, 1 par défaut. */
  readonly parts: Readonly<Record<Part, AudioParam>>;
}

/** Secondes pour que le lieu s'installe : on doit s'apercevoir qu'on l'entend, pas sursauter. */
const FADE_IN = 1.6;
/** `setTargetAtTime` : au bout de trois fois cette durée, on y est à 95 %. */
const EASE = 0.12;

export async function createSound(context: BaseAudioContext, volume = 0.6): Promise<Sound> {
  await breathe();
  const air = [noise(7, 'gauche'), noise(7, 'droite')];
  await breathe();
  const leaves = [rustling(5, 'feuilles gauche'), rustling(5, 'feuilles droite')];
  await breathe();
  const lapping = [drops(13, 'clapot gauche'), drops(13, 'clapot droite')];
  await breathe();
  // Chacun à sa place et à son rythme, de plus en plus loin.
  const crickets = ([
    [11, 0.47, 4150, -0.55, 0.021, 29], [9, 0.61, 3820, 0.6, 0.017, 37], [13, 0.53, 4480, 0.15, 0.011, 43],
  ] as const).map(([chirps, every, pitch, pan, level, period]) => ({ song: cricket(chirps, every, pitch, `grillon ${pitch}`), pan, level, period }));
  await breathe();
  const tail = echoOf(context);
  await breathe();
  const echo = new ConvolverNode(context, { buffer: tail });
  await breathe();
  return assemble(context, volume, { air, leaves, lapping, crickets, echo });
}

/** L'écho du lac, pour ce qui tinte. */
function echoOf(context: BaseAudioContext): AudioBuffer {
  const tail = context.createBuffer(2, Math.round(1.5 * context.sampleRate), context.sampleRate);
  for (const channel of [0, 1]) {
    const rng = stream(12, `écho ${channel}`);
    const samples = tail.getChannelData(channel);
    const dying = Math.exp(-5.5 / samples.length);
    let soft = 0;
    for (let i = 0, level = 1; i < samples.length; i += 1, level *= dying) {
      soft += 0.3 * (rng() * 2 - 1 - soft);
      samples[i] = soft * level;
    }
  }
  return tail;
}

interface Loops {
  readonly air: readonly Float32Array[];
  readonly leaves: readonly Float32Array[];
  readonly lapping: readonly Float32Array[];
  readonly crickets: readonly { readonly song: Float32Array; readonly pan: number; readonly level: number; readonly period: number }[];
  readonly echo: ConvolverNode;
}

function assemble(context: BaseAudioContext, volume: number, loops: Loops): Sound {
  const running: AudioScheduledSourceNode[] = [];
  const gain = (value: number, to: AudioNode): GainNode => {
    const node = new GainNode(context, { gain: value });
    node.connect(to);
    return node;
  };
  const filter = (type: BiquadFilterType, frequency: number, Q: number, to: AudioNode): BiquadFilterNode => {
    const node = new BiquadFilterNode(context, { type, frequency, Q });
    node.connect(to);
    return node;
  };
  const bufferOf = (channels: readonly Float32Array[], rate = RATE): AudioBuffer => {
    const buffer = context.createBuffer(channels.length, channels[0]!.length, rate);
    channels.forEach((samples, i) => buffer.getChannelData(i).set(samples));
    return buffer;
  };
  const loop = (buffer: AudioBuffer, to: AudioNode, playbackRate = 1): AudioBufferSourceNode => {
    const source = new AudioBufferSourceNode(context, { buffer, loop: true, playbackRate });
    source.connect(to);
    source.start();
    running.push(source);
    return source;
  };
  /** Fait respirer un réglage autour de sa valeur. Les périodes n'ont pas de multiple commun : l'ensemble ne se répète pas. */
  const sway = (param: AudioParam, depth: number, period: number): void => {
    const wave = new OscillatorNode(context, { frequency: 1 / period });
    wave.connect(new GainNode(context, { gain: depth })).connect(param);
    wave.start();
    running.push(wave);
  };
  const ease = (param: AudioParam, value: number, over = EASE): void => { param.setTargetAtTime(value, context.currentTime, over); };

  const master = gain(0, context.destination);
  const loudness = (value: number): number => value * value; // l'oreille compte en rapports
  master.gain.setValueAtTime(0, context.currentTime);
  master.gain.linearRampToValueAtTime(loudness(volume), context.currentTime + FADE_IN);

  const { echo } = loops;
  echo.connect(gain(0.35, master));

  const place = gain(3, master);
  const parts = { water: gain(1, place), wind: gain(1, place), insects: gain(1, place) };
  const air = bufferOf(loops.air);
  const foliage = bufferOf(loops.leaves);

  // Le vent : un souffle grave, et les feuilles qui lui répondent.
  const breath = gain(0.085, parts.wind);
  sway(breath.gain, 0.036, 17);
  sway(breath.gain, 0.024, 6.7);
  const throat = filter('bandpass', 390, 0.55, breath);
  sway(throat.frequency, 130, 23);
  loop(air, throat);
  const rustle = gain(0.030, parts.wind);
  sway(rustle.gain, 0.018, 17);
  sway(rustle.gain, 0.009, 4.3);
  loop(foliage, filter('bandpass', 3600, 0.5, rustle), 0.83);

  // L'eau : une vague qui monte et se retire, des bulles contre la pierre.
  const wash = gain(0.040, parts.water);
  sway(wash.gain, 0.021, 6.1);
  sway(wash.gain, 0.012, 3.7);
  loop(air, filter('bandpass', 760, 0.6, wash), 0.91);
  loop(bufferOf(loops.lapping, LOW_RATE), filter('lowpass', 2600, 0.5, gain(0.050, parts.water)));

  // Les grillons vont et viennent.
  for (const { song, pan, level, period } of loops.crickets) {
    const place = new StereoPannerNode(context, { pan });
    place.connect(parts.insects);
    const voice = gain(level, place);
    sway(voice.gain, level * 0.75, period);
    loop(bufferOf([song]), voice);
  }

  /** Un bruit bref : il s'éteint et se libère de lui-même. */
  function burst(level: number, fade: number, to: AudioNode, attack = 0.002, at = context.currentTime): GainNode {
    const envelope = gain(0, to);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + attack);
    envelope.gain.setTargetAtTime(0, at + attack, fade);
    return envelope;
  }
  function tone(from: number, to: number, slide: number, level: number, fade: number, out: AudioNode, at = context.currentTime, attack = 0.004): void {
    const wave = new OscillatorNode(context, { frequency: from });
    wave.frequency.setValueAtTime(from, at);
    if (to !== from) wave.frequency.exponentialRampToValueAtTime(to, at + slide);
    wave.connect(burst(level, fade, out, attack, at));
    wave.start(at);
    wave.stop(at + fade * 8);
  }
  function hiss(type: BiquadFilterType, frequency: number, Q: number, level: number, fade: number, offset: number): void {
    const source = new AudioBufferSourceNode(context, { buffer: air });
    source.connect(filter(type, frequency, Q, burst(level, fade, master)));
    source.start(context.currentTime, offset, fade * 8);
  }

  /** Une lame de verre qu'on effleure : la note, et des partiels qui s'éteignent avant elle. */
  function bell(pitch: number, level: number): void {
    const out = gain(1, master);
    out.connect(echo);
    for (const [ratio, force, fade] of [[1, 1, 0.42], [2.005, 0.22, 0.24], [3.93, 0.16, 0.09], [6.7, 0.05, 0.03]] as const) tone(pitch * ratio, pitch * ratio, 0, level * force, fade, out);
  }

  function play(cue: Cue): void {
    if (cue.kind === 'flower') bell(NOTES[cue.category], 0.06);
    else if (cue.kind === 'leaf') tone(420, 760, 0.09, 0.07 * cue.force, 0.05, echo, undefined, 0.02);
    else if (cue.kind === 'crack') {
      hiss('bandpass', 1500 + 900 * cue.force, 1.4, 0.26 * cue.force, 0.012, 3 * cue.force);
      tone(310, 190, 0.04, 0.16 * cue.force, 0.018, master);
    } else {
      // La terre est molle : un choc sourd, puis des miettes. Un petit haut-parleur ne rend que le souffle du milieu.
      tone(150, 46, 0.16, 0.36, 0.11, master);
      hiss('lowpass', 620, 0.7, 0.30, 0.05, 1);
      hiss('bandpass', 2400, 0.7, 0.07, 0.16, 2);
    }
  }

  /** Les bruits qui durent pendant la croissance ; ils ne se calculent que si elle est racontée. */
  function growthBed() {
    const fall = gain(0, master);
    const whistle = filter('bandpass', 500, 2.2, fall);
    loop(air, whistle);
    const wood = gain(0, master);
    const grain = loop(bufferOf([creaks(6, 'bois gauche'), creaks(6, 'bois droite')], LOW_RATE), wood);
    const leaves = gain(0, master);
    loop(foliage, filter('bandpass', 3100, 0.4, leaves));
    const hum = gain(0, master);
    const warm = filter('lowpass', 520, 0.4, hum);
    for (const [pitch, level] of [[146.83, 0.5], [147.4, 0.4], [220, 0.35], [369.99, 0.16], [440.8, 0.10]] as const) {
      const wave = new OscillatorNode(context, { type: 'triangle', frequency: pitch });
      wave.connect(gain(level, warm));
      wave.start();
      running.push(wave);
    }
    return { fall, whistle, wood, grain, leaves, hum };
  }
  let bed: ReturnType<typeof growthBed> | null = null;
  let last: number | null = null;

  return {
    parts: { water: parts.water.gain, wind: parts.wind.gain, insects: parts.insects.gain },
    setVolume(next) {
      const now = context.currentTime;
      master.gain.cancelScheduledValues(now);
      ease(master.gain, loudness(next), 0.05);
    },
    story(time) {
      if (time === null && !bed) return;
      bed ??= growthBed();
      const now = bedAt(time ?? 0);
      ease(bed.fall.gain, 0.22 * now.air, time !== null && time > 2 ? 0.02 : EASE);
      ease(bed.whistle.frequency, 380 + 900 * now.air);
      ease(bed.wood.gain, 0.2 * now.wood);
      ease(bed.grain.playbackRate, now.pitch);
      ease(bed.leaves.gain, 0.22 * now.leaves);
      ease(bed.hum.gain, 0.07 * now.hum, 0.4);
      if (time !== null && last !== null) cuesBetween(last, time).forEach(play);
      last = time;
    },
    chime: (category) => bell(NOTES[category], 0.14),
    dispose() {
      for (const source of running) source.stop();
      master.disconnect();
    },
  };
}
