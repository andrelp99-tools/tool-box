// BenitoTools: motore della schermata audio. Tutto in memoria, un solo passaggio di resa.
import { convertMedia } from '../../convert/media';
import { stretch } from './stretch';

export const FORMATS = ['mp3', 'wav', 'm4a', 'ogg', 'flac'] as const;
export type Format = (typeof FORMATS)[number];

export interface Clip {
  id: number;
  name: string;
  file: File;
  buf: AudioBuffer;
}
/** Tempi in secondi sull'audio unito, prima di velocità e ripetizioni. */
export interface Edits {
  start: number;
  end: number | null;
  volume: number;
  normalize: boolean;
  fadeIn: number;
  fadeOut: number;
  speed: number;
  /** cambiando velocità la voce resta con lo stesso tono */
  keepPitch: boolean;
  loops: number;
}
export const NO_EDITS: Edits = {
  start: 0,
  end: null,
  volume: 100,
  normalize: false,
  fadeIn: 0,
  fadeOut: 0,
  speed: 1,
  keepPitch: true,
  loops: 1
};

const RATE = 44100;
let nextId = 1;

export async function openClip(file: File): Promise<Clip> {
  const ctx = new OfflineAudioContext(2, 1, RATE);
  const buf = await ctx.decodeAudioData(await file.arrayBuffer());
  return { id: nextId++, name: file.name, file, buf };
}

export const totalOf = (clips: Clip[]) =>
  clips.reduce((n, c) => n + c.buf.duration, 0);

/** Inizio e fine del taglio, sempre dentro l'audio e mai vuoti. */
export function cutOf(total: number, e: Edits): [number, number] {
  const start = Math.min(Math.max(0, e.start), Math.max(0, total - 0.1));
  const end = Math.min(total, Math.max(start + 0.1, e.end ?? total));
  return [start, end];
}

export const lengthOf = (total: number, e: Edits) => {
  const [a, b] = cutOf(total, e);
  return ((b - a) / e.speed) * e.loops;
};

/** Picchi (0-1) dell'audio unito, per disegnare l'onda. */
export function peaksOf(clips: Clip[], n: number): number[] {
  const total = totalOf(clips);
  const out: number[] = [];
  for (const { buf } of clips) {
    const data = buf.getChannelData(0);
    const bars = Math.max(1, Math.round((buf.duration / total) * n));
    const size = data.length / bars;
    const step = Math.max(1, Math.floor(size / 400));
    for (let i = 0; i < bars; i++) {
      let max = 0;
      const to = Math.min(data.length, Math.floor((i + 1) * size));
      for (let j = Math.floor(i * size); j < to; j += step)
        max = Math.max(max, Math.abs(data[j]));
      out.push(max);
    }
  }
  return out;
}

export async function render(clips: Clip[], e: Edits): Promise<AudioBuffer> {
  const [from, to] = cutOf(totalOf(clips), e);
  const keep = e.keepPitch && e.speed !== 1;
  const rate = keep ? 1 : e.speed;
  const channels = Math.min(
    2,
    Math.max(...clips.map((c) => c.buf.numberOfChannels))
  );
  const ctx = new OfflineAudioContext(
    channels,
    Math.max(1, Math.ceil(((to - from) / rate) * RATE)),
    RATE
  );
  let at = 0;
  for (const { buf } of clips) {
    const a = Math.max(from, at);
    const b = Math.min(to, at + buf.duration);
    if (b > a) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      src.connect(ctx.destination);
      src.start((a - from) / rate, a - at, b - a);
    }
    at += buf.duration;
  }
  const mix = await ctx.startRendering();
  let once = Array.from({ length: channels }, (_, c) => mix.getChannelData(c));
  if (keep) once = stretch(once, e.speed);
  const out = new AudioBuffer({
    numberOfChannels: channels,
    length: once[0].length * e.loops,
    sampleRate: RATE
  });
  once.forEach((d, c) => {
    for (let n = 0; n < e.loops; n++)
      out.copyToChannel(d, c, n * once[0].length);
  });
  const length = out.duration;

  const data = Array.from({ length: channels }, (_, c) =>
    out.getChannelData(c)
  );
  let k = e.volume / 100;
  if (e.normalize) {
    let peak = 0;
    for (const d of data)
      for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    if (peak > 0) k *= 0.97 / peak;
  }
  const fi = Math.min(e.fadeIn, length) * RATE;
  const fo = Math.min(e.fadeOut, length) * RATE;
  for (const d of data)
    for (let i = 0; i < d.length; i++) {
      let g = k;
      if (i < fi) g *= i / fi;
      const left = d.length - 1 - i;
      if (left < fo) g *= left / fo;
      d[i] = Math.max(-1, Math.min(1, d[i] * g));
    }
  return out;
}

/** WAV PCM a 16 bit. */
export function toWav(buf: AudioBuffer): Blob {
  const ch = buf.numberOfChannels;
  const size = buf.length * ch * 2;
  const v = new DataView(new ArrayBuffer(44 + size));
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + size, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, ch, true);
  v.setUint32(24, buf.sampleRate, true);
  v.setUint32(28, buf.sampleRate * ch * 2, true);
  v.setUint16(32, ch * 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, size, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let at = 44;
  for (let i = 0; i < buf.length; i++)
    for (let c = 0; c < ch; c++, at += 2)
      v.setInt16(at, Math.round(data[c][i] * 32767), true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}

export async function exportAudio(
  clips: Clip[],
  e: Edits,
  format: Format,
  onProgress?: (p: number) => void
): Promise<File> {
  const base = clips[0].name.replace(/\.[^.]+$/, '');
  const wav = new File(
    [toWav(await render(clips, e))],
    `${base}-modificato.wav`,
    { type: 'audio/wav' }
  );
  return format === 'wav'
    ? wav
    : convertMedia(wav, format, { quality: 'high', onProgress });
}
