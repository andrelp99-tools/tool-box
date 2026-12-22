// BenitoTools: tutte le modifiche a un video in una sola conversione, sul dispositivo (mediabunny).
import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  canEncodeAudio,
  CanvasSink,
  Conversion,
  ConversionVideoOptions,
  Input,
  Mp3OutputFormat,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  QUALITY_LOW,
  QUALITY_MEDIUM,
  WebMOutputFormat
} from 'mediabunny';
import { cropPixels, isFull, Rect } from '../crop';
import { GifFile } from './gif';

export const VIDEO_FORMATS = ['mp4', 'webm', 'gif', 'mp3'] as const;
export type VideoFormat = (typeof VIDEO_FORMATS)[number];

export interface VideoEdits {
  start: number;
  end: number;
  rotate: 0 | 90 | 180 | 270;
  /** a specchio, dopo la rotazione */
  flip: boolean;
  /** sul video già girato */
  crop: Rect;
  /** lato lungo massimo in pixel, 0 = originale */
  maxSide: number;
  quality: 'same' | 'low' | 'medium' | 'high';
  /** peso massimo in MB, 0 = nessun limite */
  mb: number;
  mute: boolean;
}

export const GIF_MAX_SECONDS = 30;
const GIF_FPS = 10;
const GIF_SIDE = 480;
export class TooBigError extends Error {}
export class GifTooLongError extends Error {}

const QUALITY = {
  low: QUALITY_LOW,
  medium: QUALITY_MEDIUM,
  high: QUALITY_HIGH
};
const MIME = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  gif: 'image/gif',
  mp3: 'audio/mpeg'
};
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Bit al secondo per stare nel peso chiesto, e lato lungo adatto a quel bitrate. */
export function budget(mb: number, seconds: number, audio: boolean) {
  const sound = audio ? 96_000 : 0;
  const video = Math.floor(
    (mb * 1024 * 1024 * 8 * 0.92) / Math.max(0.5, seconds) - sound
  );
  return {
    sound,
    video: Math.max(100_000, video),
    side: video < 500_000 ? 640 : video < 1_500_000 ? 1280 : 1920
  };
}

async function audioEncoder(to: VideoFormat) {
  if (to === 'mp3' && !(await canEncodeAudio('mp3')))
    (await import('@mediabunny/mp3-encoder')).registerMp3Encoder();
  if (to === 'mp4' && !(await canEncodeAudio('aac')))
    (await import('@mediabunny/aac-encoder')).registerAacEncoder();
}

/** Con un peso massimo si riprova più stretti finché il file ci sta davvero. */
export async function exportVideo(
  file: File,
  e: VideoEdits,
  to: VideoFormat,
  onProgress: (p: number) => void,
  signal: AbortSignal
): Promise<File> {
  const max = to === 'mp4' || to === 'webm' ? e.mb * 1024 * 1024 : 0;
  let mb = e.mb;
  for (let round = 0; ; round++) {
    const out = await convert(file, { ...e, mb }, to, onProgress, signal);
    if (!max || out.size <= max || signal.aborted) return out;
    if (round === 3) throw new TooBigError();
    mb *= Math.min(0.8, (max / out.size) * 0.9);
  }
}

async function convert(
  file: File,
  e: VideoEdits,
  to: VideoFormat,
  onProgress: (p: number) => void,
  signal: AbortSignal
): Promise<File> {
  const base = file.name.replace(/\.[^.]+$/, '');
  const named = (data: BlobPart) =>
    new File(
      [data],
      to === 'mp3' ? `${base}.mp3` : `${base}-modificato.${to}`,
      { type: MIME[to] }
    );
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file)
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('video?');
    const turned = e.rotate % 180 !== 0;
    const W = turned ? track.displayHeight : track.displayWidth;
    const H = turned ? track.displayWidth : track.displayHeight;
    const crop = cropPixels(e.crop, W, H);
    if (to === 'gif') {
      const sink = new CanvasSink(track, { poolSize: 2 });
      return named(await makeGif(sink, e, crop, onProgress, signal));
    }

    await audioEncoder(to);
    const hasAudio = !!(await input.getPrimaryAudioTrack()) && !e.mute;
    const duration = await input.computeDuration();
    // se il file ci sta già non serve rovinarlo
    const fits =
      file.size * ((e.end - e.start) / duration) < e.mb * 1024 * 1024 * 0.95;
    const cap = e.mb && !fits ? budget(e.mb, e.end - e.start, hasAudio) : null;
    let video: ConversionVideoOptions = { discard: true };
    if (to !== 'mp3') {
      video = {
        rotate: e.rotate,
        flip: e.flip,
        // molti lettori ignorano lo specchio scritto solo nei dati del file
        allowTransformationMetadata: !e.flip,
        bitrate: cap
          ? cap.video
          : e.mb || e.quality === 'same'
            ? QUALITY_HIGH
            : QUALITY[e.quality],
        forceTranscode: !!cap || (!e.mb && e.quality !== 'same')
      };
      if (!isFull(e.crop))
        video.crop = {
          left: crop.x,
          top: crop.y,
          width: crop.w,
          height: crop.h
        };
      const side = Math.min(e.maxSide || Infinity, cap?.side ?? Infinity);
      const k = side / Math.max(crop.w, crop.h);
      if (k < 1) {
        video.width = even(crop.w * k);
        video.height = even(crop.h * k);
        video.fit = 'fill';
      }
    }
    const cut = e.start > 0.01 || e.end < duration - 0.05;
    const target = new BufferTarget();
    const format =
      to === 'mp4'
        ? new Mp4OutputFormat()
        : to === 'webm'
          ? new WebMOutputFormat()
          : new Mp3OutputFormat();
    const conversion = await Conversion.init({
      input,
      output: new Output({ format, target }),
      trim: cut ? { start: e.start, end: e.end } : undefined,
      video,
      audio:
        e.mute && to !== 'mp3'
          ? { discard: true }
          : cap && to !== 'mp3'
            ? { bitrate: cap.sound || 96_000, forceTranscode: true }
            : { bitrate: QUALITY_HIGH }
    });
    // una traccia scartata senza chiederlo darebbe un video muto o senza immagini
    const lost = conversion.discardedTracks.filter(
      (d) =>
        d.reason !== 'discarded_by_user' &&
        (d.track.type === 'video' || d.track.type === 'audio')
    );
    if (!conversion.isValid || lost.length)
      throw new Error(
        lost.map((d) => `${d.track.type}: ${d.reason}`).join(', ') ||
          'nessuna traccia'
      );
    conversion.onProgress = (p) => onProgress(p);
    const stop = () => void conversion.cancel();
    signal.addEventListener('abort', stop);
    try {
      signal.throwIfAborted();
      await conversion.execute();
    } finally {
      signal.removeEventListener('abort', stop);
    }
    if (!target.buffer) throw new Error('Nessun risultato');
    return named(target.buffer);
  } finally {
    input.dispose();
  }
}

async function makeGif(
  sink: CanvasSink,
  e: VideoEdits,
  crop: { x: number; y: number; w: number; h: number },
  onProgress: (p: number) => void,
  signal: AbortSignal
) {
  const seconds = e.end - e.start;
  if (seconds > GIF_MAX_SECONDS + 0.05) throw new GifTooLongError();
  const n = Math.max(1, Math.floor(seconds * GIF_FPS));
  const k = Math.min(1, (e.maxSide || GIF_SIDE) / Math.max(crop.w, crop.h));
  const w = Math.max(1, Math.round(crop.w * k));
  const h = Math.max(1, Math.round(crop.h * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const gif = new GifFile(w, h, n);
  const times = Array.from({ length: n }, (_, i) => e.start + i / GIF_FPS);
  let done = 0;
  for await (const f of sink.canvasesAtTimestamps(times)) {
    signal.throwIfAborted();
    if (f) {
      const { width, height } = f.canvas;
      const turned = e.rotate % 180 !== 0;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.translate(
        (turned ? height : width) / 2 - crop.x,
        (turned ? width : height) / 2 - crop.y
      );
      ctx.scale(e.flip ? -1 : 1, 1);
      ctx.rotate((e.rotate * Math.PI) / 180);
      ctx.drawImage(f.canvas, -width / 2, -height / 2);
    }
    gif.add(ctx.getImageData(0, 0, w, h).data, 100 / GIF_FPS);
    onProgress(++done / n);
    // lascia respirare la pagina (percentuale e tasto Ferma)
    await new Promise((r) => setTimeout(r));
  }
  return gif.done();
}
