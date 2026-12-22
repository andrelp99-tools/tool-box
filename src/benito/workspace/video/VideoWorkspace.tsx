// BenitoTools: apri un video e trovi tutte le modifiche in un'unica schermata, con un solo salvataggio.
import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useSearchParams } from 'react-router-dom';
import type { MediaInfo } from '../../convert/media';
import { setCurrentTool } from '../../currentTool';
import { addToHistory, formatBytes } from '../../history';
import { downloadFile } from '../../share';
import { takePendingFiles } from '../../sharedFiles';
import { Check, Range, Seg } from '../controls';
import {
  fitRatio,
  flipCrop,
  FULL,
  isFull,
  ratioOf,
  turnCrop,
  turnRatio
} from '../crop';
import { CropBox } from '../CropBox';
import { Frame } from '../Frame';
import { Ic, IconName } from '../icons';
import { More } from '../More';
import { Result } from '../Result';
import { fmt, useWt } from '../strings';
import { useDropFiles } from '../useDropFiles';
import type { VideoEdits, VideoFormat } from './engine';
import { useVt } from './strings';

const IDS = [
  'taglia',
  'ritaglia',
  'ruota',
  'misura',
  'comprimi',
  'muto'
] as const;
type Id = (typeof IDS)[number];
const ICONS: Record<Id, IconName> = {
  taglia: 'scissors',
  ritaglia: 'crop',
  ruota: 'rotate-clockwise',
  misura: 'dimensions',
  comprimi: 'file-zip',
  muto: 'volume-off'
};
const ACCEPT = ['video/*', '.mkv', '.mov', '.avi', '.ts', '.m4v'];
const FORMATS: VideoFormat[] = ['mp4', 'webm', 'gif', 'mp3'];
const clock = (s: number) =>
  `${Math.floor(s / 60)}:${(Math.floor(s * 10) / 10 - Math.floor(s / 60) * 60)
    .toFixed(1)
    .padStart(4, '0')}`;

type Edits = VideoEdits & { ratio: string };
interface Open {
  file: File;
  info: MediaInfo;
}
const fresh = (duration = 0): Edits => ({
  start: 0,
  end: duration,
  rotate: 0,
  flip: false,
  crop: FULL,
  ratio: '',
  maxSide: 0,
  quality: 'same',
  mb: 0,
  mute: false
});
const KEYS: Record<Id, (keyof Edits)[]> = {
  taglia: ['start', 'end'],
  ritaglia: ['crop', 'ratio'],
  ruota: ['rotate', 'flip'],
  misura: ['maxSide'],
  comprimi: ['quality', 'mb'],
  muto: ['mute']
};

// Il lavoro resta in memoria se si passa a un'altra pagina dell'app e si torna.
let kept: { v: Open; e: Edits } | null = null;

export default function VideoWorkspace() {
  const wt = useWt();
  const w = wt.pdf;
  const x = useVt();
  const [params, setParams] = useSearchParams();
  const [v, setV] = useState<Open | null>(kept?.v ?? null);
  const [e, setE] = useState<Edits>(kept?.e ?? fresh());
  const [url, setUrl] = useState('');
  const [opening, setOpening] = useState(false);
  const [noPreview, setNoPreview] = useState(false);
  const [sel, setSel] = useState<Id | null>(null);
  const [format, setFormat] = useState<VideoFormat>('mp4');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState('');
  const [result, setResult] = useState<File | null>(null);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const abort = useRef<AbortController | null>(null);
  const busy = progress !== null;
  const info = v?.info;
  const duration = info?.duration ?? 0;

  useEffect(() => {
    kept = v ? { v, e } : null;
  }, [v, e]);

  const set = (p: Partial<Edits>) => {
    setResult(null);
    setFailed('');
    setE((q) => ({ ...q, ...p }));
  };
  const isOn = (id: Id) => {
    const d = fresh(duration);
    return id === 'ritaglia'
      ? !isFull(e.crop)
      : KEYS[id].some((k) => e[k] !== d[k]);
  };
  const reset = (id: Id) => {
    const d = fresh(duration);
    set({
      ...Object.fromEntries(KEYS[id].map((k) => [k, d[k]])),
      // il ritaglio era sul video girato: da dritto non varrebbe più
      ...(id === 'ruota' && isOn('ruota') ? { crop: FULL, ratio: '' } : {})
    });
    if (sel === id) setSel(null);
  };

  const openFile = async (f: File) => {
    if (abort.current) return;
    setOpening(true);
    setError('');
    setFailed('');
    setResult(null);
    try {
      const { getMediaInfo } = await import('../../convert/media');
      const m = await getMediaInfo(f);
      if (!m.width) throw new Error('no video track');
      setV({ file: f, info: m });
      setE(fresh(m.duration));
      setNoPreview(false);
      setPlaying(false);
      setNow(0);
      if (!m.hasAudio) setFormat((p) => (p === 'mp3' ? 'mp4' : p));
    } catch (err) {
      console.error(err);
      setError(fmt(x.bad, { name: f.name }));
    } finally {
      setOpening(false);
    }
  };

  useEffect(() => {
    setCurrentTool('video', 'Video');
    const m = params.get('m') as Id;
    const f = params.get('f') as VideoFormat;
    if (IDS.includes(m)) setSel(m);
    if (FORMATS.includes(f)) setFormat(f);
    if (m || f) setParams({}, { replace: true });
    const [file] = takePendingFiles(ACCEPT);
    if (file) openFile(file);
    return () => abort.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const file = v?.file;
  useEffect(() => {
    if (!file) return setUrl('');
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const optRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sel && file && sel !== 'ritaglia')
      optRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [sel, file]);

  const drop = useDropFiles(([f]) => f && openFile(f));

  const seek = (t: number) => {
    setNow(t);
    if (player.current) player.current.currentTime = t;
  };
  const toggle = () => {
    const p = player.current;
    if (!p) return;
    if (!p.paused) return p.pause();
    if (p.currentTime < e.start || p.currentTime >= e.end - 0.05)
      p.currentTime = e.start;
    p.play().catch(() => undefined);
  };

  const save = async () => {
    if (!v || busy) return;
    const ctrl = new AbortController();
    abort.current = ctrl;
    player.current?.pause();
    setProgress(0);
    setFailed('');
    setResult(null);
    const engine = await import('./engine').catch(() => null);
    try {
      if (!engine) throw new Error('offline');
      const out = await engine.exportVideo(
        v.file,
        e,
        format,
        setProgress,
        ctrl.signal
      );
      if (ctrl.signal.aborted) return;
      downloadFile(out, out.name);
      addToHistory(out);
      setResult(out);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      console.error(err);
      setFailed(
        engine && err instanceof engine.GifTooLongError
          ? fmt(x.gifLong, { n: engine.GIF_MAX_SECONDS })
          : engine && err instanceof engine.TooBigError
            ? fmt(x.tooBig, { n: e.mb })
            : fmt(w.error, { msg: (err as Error)?.message ?? String(err) })
      );
    } finally {
      abort.current = null;
      setProgress(null);
    }
  };

  const close = () => {
    if (IDS.some(isOn) && !result && !window.confirm(x.closeConfirm)) return;
    setV(null);
    setE(fresh());
    setSel(null);
    setResult(null);
    setFailed('');
  };

  const turned = e.rotate % 180 !== 0;
  const [W, H] = info
    ? turned
      ? [info.height, info.width]
      : [info.width, info.height]
    : [1, 1];
  const cropping = sel === 'ritaglia';

  const panel = (id: Id) => {
    switch (id) {
      case 'taglia':
        return (
          <>
            <Range
              label={`${x.start} ${clock(e.start)}`}
              value={Number(e.start.toFixed(1))}
              min={0}
              max={duration}
              step={0.1}
              unit=" s"
              onChange={(t) => {
                const start = Math.min(t, Math.max(0, e.end - 0.2));
                set({ start });
                seek(start);
              }}
            />
            <Range
              label={`${x.end} ${clock(e.end)}`}
              value={Number(e.end.toFixed(1))}
              min={0}
              max={duration}
              step={0.1}
              unit=" s"
              onChange={(t) => {
                const end = Math.max(
                  t >= duration - 0.1 ? duration : t,
                  Math.min(duration, e.start + 0.2)
                );
                set({ end });
                seek(end);
              }}
            />
            <p>{fmt(x.length, { t: clock(e.end - e.start) })}</p>
          </>
        );
      case 'ritaglia':
        return (
          <>
            <p>{x.boxHint}</p>
            <Seg
              label={x.ratio}
              value={e.ratio}
              options={[
                ['', x.free],
                ['9:16', '9:16'],
                ['16:9', '16:9'],
                ['1:1', '1:1'],
                ['4:5', '4:5']
              ]}
              onChange={(ratio) =>
                set({
                  ratio,
                  crop: fitRatio(ratio ? FULL : e.crop, ratioOf(ratio), W, H)
                })
              }
            />
          </>
        );
      case 'ruota':
        return (
          <>
            <div className="row">
              <button
                type="button"
                className="pl"
                onClick={() =>
                  set({
                    // con lo specchio attivo il verso si inverte
                    rotate: ((e.rotate + (e.flip ? 270 : 90)) %
                      360) as Edits['rotate'],
                    crop: turnCrop(e.crop),
                    ratio: turnRatio(e.ratio)
                  })
                }
              >
                {x.turn}
              </button>
            </div>
            <Check
              label={x.flip}
              value={e.flip}
              onChange={(flip) => set({ flip, crop: flipCrop(e.crop) })}
            />
          </>
        );
      case 'misura':
        return (
          <Seg
            label={x.side}
            value={e.maxSide}
            options={[
              [0, x.same],
              [1920, '1920 px'],
              [1280, '1280 px'],
              [854, '854 px'],
              [640, '640 px'],
              [320, '320 px']
            ]}
            onChange={(maxSide) => set({ maxSide })}
          />
        );
      case 'comprimi':
        return (
          <>
            <Seg
              label={x.mb}
              value={e.mb}
              options={[
                [0, x.noMb],
                [10, '10 MB'],
                [15, 'WhatsApp (16 MB)'],
                [24, 'Email (25 MB)'],
                [50, '50 MB'],
                [95, '100 MB']
              ]}
              onChange={(mb) => set({ mb })}
            />
            {!e.mb && (
              <Seg
                label={x.quality}
                value={e.quality}
                options={[
                  ['same', x.same],
                  ['high', x.high],
                  ['medium', x.medium],
                  ['low', x.low]
                ]}
                onChange={(quality) => set({ quality })}
              />
            )}
            {!!e.mb && <p>{x.mbHint}</p>}
          </>
        );
      default:
        return info!.hasAudio ? (
          <Check
            label={x.muteCheck}
            value={e.mute}
            onChange={(mute) => set({ mute })}
          />
        ) : (
          <p>{x.noAudio}</p>
        );
    }
  };

  return (
    <Frame kind="video" className="bench">
      <Helmet title="Video - BenitoTools" />
      <input
        ref={input}
        hidden
        type="file"
        accept={ACCEPT.join(',')}
        onChange={(ev) => {
          const f = ev.target.files?.[0];
          ev.target.value = '';
          if (f) openFile(f);
        }}
      />
      <section className="stage" {...drop.props}>
        {v && info && (
          <div className="fname">
            <h1>{v.file.name}</h1>
            <span>
              {clock(info.duration)}, {info.width}×{info.height},{' '}
              {formatBytes(v.file.size)}
            </span>
            <button
              type="button"
              className="sbtn"
              disabled={busy}
              onClick={close}
              aria-label={w.close}
              title={w.close}
            >
              <Ic n="x" />
            </button>
          </div>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <div className="view">
          {opening ? (
            <p role="status">{w.opening}</p>
          ) : !v || !info ? (
            <button
              type="button"
              className={`openbox ${drop.over ? 'over' : ''}`}
              onClick={() => input.current!.click()}
            >
              <Ic n="upload" />
              <h2>{x.open}</h2>
              <span>{x.openHint}</span>
            </button>
          ) : noPreview ? (
            <p>{x.noPreview}</p>
          ) : (
            url && (
              <>
                <div
                  className="frame"
                  style={{
                    width: `min(100%, calc(54dvh * ${W / H}))`,
                    aspectRatio: `${W} / ${H}`
                  }}
                >
                  <video
                    ref={player}
                    src={url}
                    playsInline
                    preload="auto"
                    muted={e.mute}
                    onClick={toggle}
                    onError={() => setNoPreview(true)}
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onTimeUpdate={(ev) => {
                      const p = ev.currentTarget;
                      setNow(p.currentTime);
                      if (!p.paused && p.currentTime >= e.end) p.pause();
                    }}
                    style={{
                      width: `${(info.width / W) * 100}%`,
                      height: `${(info.height / H) * 100}%`,
                      transform: `translate(-50%, -50%) scaleX(${
                        e.flip ? -1 : 1
                      }) rotate(${e.rotate}deg)`
                    }}
                  />
                  {(cropping || !isFull(e.crop)) && (
                    <CropBox
                      rect={e.crop}
                      ratio={ratioOf(e.ratio)}
                      W={W}
                      H={H}
                      label={x.box}
                      onChange={cropping ? (crop) => set({ crop }) : undefined}
                    />
                  )}
                </div>
                <div className="play">
                  <button
                    type="button"
                    className="sbtn"
                    aria-label={playing ? x.pause : x.play}
                    onClick={toggle}
                  >
                    <Ic n={playing ? 'player-pause' : 'player-play'} />
                  </button>
                  <input
                    type="range"
                    aria-label={x.position}
                    min={0}
                    max={duration}
                    step={0.05}
                    value={now}
                    onChange={(ev) => seek(Number(ev.target.value))}
                  />
                  <span>{clock(now)}</span>
                </div>
              </>
            )
          )}
        </div>
        {v && (
          <div className="doneb">
            {IDS.some(isOn) ? (
              IDS.filter(isOn).map((id) => (
                <button
                  type="button"
                  key={id}
                  disabled={busy}
                  aria-label={fmt(w.remove, { name: x.tools[id] })}
                  onClick={() => reset(id)}
                >
                  {x.tools[id]}
                  <Ic n="x" />
                </button>
              ))
            ) : (
              <p>{x.hint}</p>
            )}
          </div>
        )}
      </section>

      <section className="side">
        <div className="tools">
          <h2>{w.edits}</h2>
          <div className="kgrid">
            {IDS.map((id) => (
              <React.Fragment key={id}>
                <button
                  type="button"
                  className={`k ${v && isOn(id) ? 'ok' : ''}`}
                  aria-expanded={!!v && sel === id}
                  disabled={!v || busy}
                  onClick={() => setSel(sel === id ? null : id)}
                >
                  <Ic n={ICONS[id]} />
                  {x.tools[id]}
                </button>
                {v && sel === id && (
                  <div className="opt" ref={optRef}>
                    <h3>{x.tools[id]}</h3>
                    {panel(id)}
                    <div className="row">
                      <button
                        type="button"
                        className="go"
                        onClick={() => setSel(null)}
                      >
                        {w.done}
                      </button>
                      <button
                        type="button"
                        className="pl"
                        disabled={busy}
                        onClick={() => reset(id)}
                      >
                        {w.off}
                      </button>
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
          <More
            kind="video"
            links={x.links}
            getFiles={() => (v ? [v.file] : [])}
          />
        </div>
        <div className="save">
          <h2>{w.saveAs}</h2>
          <div className="seg fmts" role="group" aria-label={w.saveAs}>
            {FORMATS.map((f) => (
              <button
                type="button"
                key={f}
                aria-pressed={f === format}
                disabled={busy || (f === 'mp3' && info && !info.hasAudio)}
                onClick={() => {
                  setResult(null);
                  setFailed('');
                  setFormat(f);
                }}
              >
                {f === 'mp3'
                  ? x.audioOnly
                  : f === 'webm'
                    ? 'WebM'
                    : f.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="go"
            disabled={!v || busy}
            onClick={save}
          >
            <Ic n="download" />
            {fmt(w.save, {
              f: format === 'webm' ? 'WebM' : format.toUpperCase()
            })}
          </button>
          {busy && (
            <div className="row">
              <p className="msg" role="status">
                {fmt(x.working, { p: Math.round(progress * 100) })}
              </p>
              <button
                type="button"
                className="pl"
                onClick={() => abort.current?.abort()}
              >
                {x.stop}
              </button>
            </div>
          )}
          {failed && (
            <p className="msg bad" role="alert">
              {failed}
            </p>
          )}
          {result && <Result file={result} />}
        </div>
      </section>
    </Frame>
  );
}
