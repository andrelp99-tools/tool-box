// BenitoTools: tutte le modifiche a un video in una sola conversione, sul dispositivo (mediabunny).
import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  canEncodeAudio,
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

export const VIDEO_FORMATS = ['mp4', 'webm', 'mp3'] as const;
export type VideoFormat = (typeof VIDEO_FORMATS)[number];

export interface VideoEdits {
  trim?: { start: number; end: number };
  rotate?: 0 | 90 | 180 | 270;
  flip?: boolean;
  /** lato lungo massimo in pixel */
  maxSide?: number;
  quality?: 'low' | 'medium' | 'high';
  mute?: boolean;
}

const QUALITY = {
  low: QUALITY_LOW,
  medium: QUALITY_MEDIUM,
  high: QUALITY_HIGH
};
const MIME = { mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg' };
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

async function audioEncoder(to: VideoFormat) {
  if (to === 'mp3' && !(await canEncodeAudio('mp3')))
    (await import('@mediabunny/mp3-encoder')).registerMp3Encoder();
  if (to === 'mp4' && !(await canEncodeAudio('aac')))
    (await import('@mediabunny/aac-encoder')).registerAacEncoder();
}

export async function exportVideo(
  file: File,
  e: VideoEdits,
  to: VideoFormat,
  onProgress: (p: number) => void,
  signal: AbortSignal
): Promise<File> {
  await audioEncoder(to);
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file)
  });
  const target = new BufferTarget();
  const format =
    to === 'mp4'
      ? new Mp4OutputFormat()
      : to === 'webm'
        ? new WebMOutputFormat()
        : new Mp3OutputFormat();
  try {
    let video: ConversionVideoOptions = { discard: true };
    if (to !== 'mp3') {
      video = { rotate: e.rotate ?? 0, flip: e.flip };
      if (e.quality) {
        video.bitrate = QUALITY[e.quality];
        video.forceTranscode = true;
      }
      const track = e.maxSide ? await input.getPrimaryVideoTrack() : null;
      if (track) {
        // le misure valgono dopo la rotazione
        const turned = (e.rotate ?? 0) % 180 !== 0;
        const w = turned ? track.displayHeight : track.displayWidth;
        const h = turned ? track.displayWidth : track.displayHeight;
        const k = e.maxSide! / Math.max(w, h);
        if (k < 1) {
          video.width = even(w * k);
          video.height = even(h * k);
          video.fit = 'fill';
        }
      }
    }
    const conversion = await Conversion.init({
      input,
      output: new Output({ format, target }),
      trim: e.trim,
      video,
      audio:
        e.mute && to !== 'mp3'
          ? { discard: true }
          : e.quality
            ? { bitrate: QUALITY[e.quality] }
            : {}
    });
    // una traccia scartata senza chiederlo darebbe un video muto o senza immagini
    const lost = conversion.discardedTracks.filter(
      (d) => d.reason !== 'discarded_by_user'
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
    const base = file.name.replace(/\.[^.]+$/, '');
    return new File(
      [target.buffer],
      to === 'mp3' ? `${base}.mp3` : `${base}-modificato.${to}`,
      { type: MIME[to] }
    );
  } finally {
    input.dispose();
  }
}
