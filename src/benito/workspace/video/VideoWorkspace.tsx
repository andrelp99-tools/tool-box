// BenitoTools: apri un video e trovi tutte le modifiche in un'unica schermata, con un solo salvataggio.
import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { MediaInfo } from '../../convert/media';
import { setCurrentTool } from '../../currentTool';
import { addToHistory, formatBytes } from '../../history';
import { canShareFiles, downloadFile, shareFiles } from '../../share';
import { setPendingFiles, takePendingFiles } from '../../sharedFiles';
import { Check, Range, Seg } from '../controls';
import { Frame } from '../Frame';
import { Ic, IconName } from '../icons';
import { fmt, useWt } from '../strings';
import { useDropFiles } from '../useDropFiles';
import type { VideoEdits, VideoFormat } from './engine';

const it = {
  open: 'Apri un video',
  openHint: 'Resta sul tuo dispositivo.',
  bad: 'Non riesco ad aprire "{name}" come video.',
  hint: 'Scegli le modifiche: si applicano tutte quando salvi.',
  noPreview: 'Il browser non mostra l’anteprima, ma puoi provare a salvare.',
  closeConfirm: 'Chiudere il video? Le modifiche non salvate vanno perse.',
  taglia: 'Taglia',
  ruota: 'Ruota e specchia',
  misura: 'Ridimensiona',
  comprimi: 'Comprimi',
  muto: 'Togli audio',
  start: 'Inizio',
  end: 'Fine',
  length: 'Durata: {t}',
  flip: 'Specchia in orizzontale',
  turn: 'Rotazione',
  side: 'Lato lungo massimo',
  quality: 'Qualità',
  low: 'Bassa',
  medium: 'Media',
  high: 'Alta',
  muteHint: 'Il video salvato non avrà audio.',
  audioOnly: 'Solo audio (MP3)',
  noAudio: 'Questo video non ha audio.',
  working: 'Preparo il video… {p}%',
  stop: 'Ferma',
  more: 'Altri strumenti',
  links: {
    'converters/video-to-gif': 'Crea GIF',
    'video/crop-video': 'Ritaglia',
    'video/merge-video': 'Unisci video',
    'video/change-speed': 'Cambia velocità',
    'video/add-audio': 'Aggiungi audio',
    'video/comprimi': 'Comprimi a una dimensione'
  }
};
const en: typeof it = {
  open: 'Open a video',
  openHint: 'It stays on your device.',
  bad: 'Cannot open "{name}" as a video.',
  hint: 'Choose the edits: they all apply when you save.',
  noPreview: 'The browser cannot preview it, but you can try saving.',
  closeConfirm: 'Close the video? Unsaved changes will be lost.',
  taglia: 'Trim',
  ruota: 'Rotate and mirror',
  misura: 'Resize',
  comprimi: 'Compress',
  muto: 'Remove audio',
  start: 'Start',
  end: 'End',
  length: 'Length: {t}',
  flip: 'Mirror horizontally',
  turn: 'Rotation',
  side: 'Longest side',
  quality: 'Quality',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  muteHint: 'The saved video will have no audio.',
  audioOnly: 'Audio only (MP3)',
  noAudio: 'This video has no audio.',
  working: 'Preparing the video… {p}%',
  stop: 'Stop',
  more: 'More tools',
  links: {
    'converters/video-to-gif': 'Make a GIF',
    'video/crop-video': 'Crop',
    'video/merge-video': 'Merge videos',
    'video/change-speed': 'Change speed',
    'video/add-audio': 'Add audio',
    'video/comprimi': 'Compress to a size'
  }
};

const IDS = ['taglia', 'ruota', 'misura', 'comprimi', 'muto'] as const;
type Id = (typeof IDS)[number];
const ICONS: Record<Id, IconName> = {
  taglia: 'crop',
  ruota: 'rotate-clockwise',
  misura: 'arrows-exchange',
  comprimi: 'file-zip',
  muto: 'eye-off'
};
const ACCEPT = ['video/*'];
const clock = (s: number) =>
  `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

type Turn = 0 | 90 | 180 | 270;
const fresh = {
  start: 0,
  end: 0,
  turn: 90 as Turn,
  flip: false,
  side: 1280,
  quality: 'medium' as 'low' | 'medium' | 'high'
};

export default function VideoWorkspace() {
  const wt = useWt();
  const w = wt.pdf;
  const { i18n } = useTranslation();
  const v = i18n.language?.startsWith('en') ? en : it;
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [info, setInfo] = useState<MediaInfo | null>(null);
  const [opening, setOpening] = useState(false);
  const [noPreview, setNoPreview] = useState(false);
  const [o, setO] = useState(fresh);
  const [on, setOn] = useState<Id[]>([]);
  const [sel, setSel] = useState<Id | null>(null);
  const [format, setFormat] = useState<VideoFormat>('mp4');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState('');
  const [result, setResult] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const abort = useRef<AbortController | null>(null);
  const busy = progress !== null;
  const has = !!file && !!info;

  const set = (p: Partial<typeof fresh>) => {
    setResult(null);
    setO((x) => ({ ...x, ...p }));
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
      setFile(f);
      setInfo(m);
      setO({ ...fresh, end: m.duration });
      setOn([]);
      setSel(null);
      setNoPreview(false);
    } catch (e) {
      console.error(e);
      setError(fmt(v.bad, { name: f.name }));
    } finally {
      setOpening(false);
    }
  };

  useEffect(() => {
    setCurrentTool('video', 'Video');
    const [f] = takePendingFiles(ACCEPT);
    if (f) openFile(f);
    return () => abort.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!file) return setUrl('');
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const drop = useDropFiles(([f]) => f && openFile(f));
  const active = (id: Id) => on.includes(id) || sel === id;

  const seek = (t: number) => {
    if (player.current) player.current.currentTime = t;
  };
  const apply = (id: Id) => {
    setResult(null);
    setOn((p) => (p.includes(id) ? p : [...p, id]));
    setSel(null);
  };
  const remove = (id: Id) => {
    setResult(null);
    setOn((p) => p.filter((x) => x !== id));
    if (sel === id) setSel(null);
  };

  const save = async () => {
    if (!file || !info || busy) return;
    const ctrl = new AbortController();
    abort.current = ctrl;
    setProgress(0);
    setFailed('');
    setResult(null);
    // uno strumento aperto e non ancora applicato vale comunque
    if (sel) apply(sel);
    const e: VideoEdits = {
      trim: active('taglia') ? { start: o.start, end: o.end } : undefined,
      rotate: active('ruota') ? o.turn : 0,
      flip: active('ruota') && o.flip,
      maxSide: active('misura') ? o.side : undefined,
      quality: active('comprimi') ? o.quality : undefined,
      mute: active('muto')
    };
    try {
      const { exportVideo } = await import('./engine');
      const out = await exportVideo(file, e, format, setProgress, ctrl.signal);
      if (ctrl.signal.aborted) return;
      downloadFile(out, out.name);
      addToHistory(out);
      setResult(out);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      console.error(err);
      setFailed(fmt(w.error, { msg: (err as Error)?.message ?? String(err) }));
    } finally {
      abort.current = null;
      setProgress(null);
    }
  };

  const close = () => {
    if (on.length && !result && !window.confirm(v.closeConfirm)) return;
    setFile(null);
    setInfo(null);
    setOn([]);
    setSel(null);
    setResult(null);
    setFailed('');
  };

  const panel = (id: Id) => {
    switch (id) {
      case 'taglia':
        return (
          <>
            <Range
              label={`${v.start} ${clock(o.start)}`}
              value={o.start}
              min={0}
              max={info!.duration}
              step={0.1}
              unit=" s"
              onChange={(x) => {
                const start = Math.min(x, Math.max(0, o.end - 0.1));
                set({ start });
                seek(start);
              }}
            />
            <Range
              label={`${v.end} ${clock(o.end)}`}
              value={o.end}
              min={0}
              max={info!.duration}
              step={0.1}
              unit=" s"
              onChange={(x) => {
                const end = Math.min(
                  info!.duration,
                  Math.max(x, o.start + 0.1)
                );
                set({ end });
                seek(end);
              }}
            />
            <p>{fmt(v.length, { t: clock(o.end - o.start) })}</p>
          </>
        );
      case 'ruota':
        return (
          <>
            <Seg
              label={v.turn}
              value={o.turn}
              options={[
                [0, '0°'],
                [90, '90°'],
                [180, '180°'],
                [270, '270°']
              ]}
              onChange={(turn) => set({ turn })}
            />
            <Check
              label={v.flip}
              value={o.flip}
              onChange={(flip) => set({ flip })}
            />
          </>
        );
      case 'misura':
        return (
          <Seg
            label={v.side}
            value={o.side}
            options={[
              [1920, '1920'],
              [1280, '1280'],
              [854, '854'],
              [640, '640']
            ]}
            onChange={(side) => set({ side })}
          />
        );
      case 'comprimi':
        return (
          <Seg
            label={v.quality}
            value={o.quality}
            options={[
              ['low', v.low],
              ['medium', v.medium],
              ['high', v.high]
            ]}
            onChange={(quality) => set({ quality })}
          />
        );
      default:
        return <p>{v.muteHint}</p>;
    }
  };

  const turn = active('ruota') ? o.turn : 0;
  // girato di lato il video deve stare nello stesso riquadro
  const shrink =
    info && turn % 180
      ? Math.min(info.width, info.height) / Math.max(info.width, info.height)
      : 1;

  return (
    <Frame kind="video" className="bench">
      <Helmet title="Video - BenitoTools" />
      <input
        ref={input}
        hidden
        type="file"
        accept="video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) openFile(f);
        }}
      />
      <section className="stage" {...drop.props}>
        {has && (
          <div className="fname">
            <h1>{file.name}</h1>
            <span>
              {clock(info.duration)}, {info.width}×{info.height},{' '}
              {formatBytes(file.size)}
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
          ) : !has ? (
            <button
              type="button"
              className={`openbox ${drop.over ? 'over' : ''}`}
              onClick={() => input.current!.click()}
            >
              <Ic n="upload" />
              <h2>{v.open}</h2>
              <span>{v.openHint}</span>
            </button>
          ) : noPreview ? (
            <p>{v.noPreview}</p>
          ) : (
            url && (
              <video
                ref={player}
                src={url}
                controls
                playsInline
                muted={active('muto')}
                onError={() => setNoPreview(true)}
                onTimeUpdate={(e) => {
                  const p = e.currentTarget;
                  if (active('taglia') && !p.paused && p.currentTime >= o.end)
                    p.pause();
                }}
                style={{
                  maxWidth: '100%',
                  maxHeight: '60dvh',
                  borderRadius: 12,
                  transform: `scale(${shrink}) ${
                    active('ruota') && o.flip ? 'scaleX(-1)' : ''
                  } rotate(${turn}deg)`
                }}
              />
            )
          )}
        </div>
        {has && (
          <div className="doneb">
            {on.length ? (
              on.map((id) => (
                <button
                  type="button"
                  key={id}
                  disabled={busy}
                  aria-label={fmt(w.remove, { name: v[id] })}
                  onClick={() => remove(id)}
                >
                  {v[id]}
                  <Ic n="x" />
                </button>
              ))
            ) : (
              <p>{v.hint}</p>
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
                  className={`k ${on.includes(id) ? 'ok' : ''}`}
                  aria-expanded={has && sel === id}
                  disabled={!has || busy}
                  onClick={() => setSel(sel === id ? null : id)}
                >
                  <Ic n={ICONS[id]} />
                  {v[id]}
                </button>
                {has && sel === id && (
                  <div className="opt">
                    <h3>{v[id]}</h3>
                    {panel(id)}
                    <div className="row">
                      <button
                        type="button"
                        className="go"
                        disabled={busy}
                        onClick={() => apply(id)}
                      >
                        {on.includes(id) ? w.done : w.apply}
                      </button>
                      <button
                        type="button"
                        className="pl"
                        disabled={busy}
                        onClick={() => remove(id)}
                      >
                        {on.includes(id) ? w.off : w.dismiss}
                      </button>
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
          <h2 style={{ marginTop: 24 }}>{v.more}</h2>
          <div className="list">
            {Object.entries(v.links).map(([path, name]) => (
              <Link
                key={path}
                to={`/${path}`}
                onClick={() => file && setPendingFiles([file])}
              >
                {name}
              </Link>
            ))}
          </div>
        </div>
        <div className="save">
          <h2>{w.saveAs}</h2>
          <div className="seg fmts" role="group" aria-label={w.saveAs}>
            {(
              [
                ['mp4', 'MP4'],
                ['webm', 'WebM'],
                ['mp3', v.audioOnly]
              ] as [VideoFormat, string][]
            ).map(([f, name]) => (
              <button
                type="button"
                key={f}
                aria-pressed={f === format}
                disabled={busy}
                onClick={() => {
                  setResult(null);
                  setFormat(f);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="go"
            disabled={!has || busy || (format === 'mp3' && !info.hasAudio)}
            onClick={save}
          >
            <Ic n="download" />
            {fmt(w.save, {
              f: format === 'webm' ? 'WebM' : format.toUpperCase()
            })}
          </button>
          {has && format === 'mp3' && !info.hasAudio && (
            <p className="msg">{v.noAudio}</p>
          )}
          {busy && (
            <div className="row">
              <p className="msg" role="status">
                {fmt(v.working, { p: Math.round(progress * 100) })}
              </p>
              <button
                type="button"
                className="pl"
                onClick={() => abort.current?.abort()}
              >
                {v.stop}
              </button>
            </div>
          )}
          {failed && (
            <p className="msg bad" role="alert">
              {failed}
            </p>
          )}
          {result && (
            <div role="status">
              <p className="msg">
                {fmt(w.saved, {
                  name: result.name,
                  size: formatBytes(result.size)
                })}
              </p>
              <div className="row">
                <button
                  type="button"
                  className="pl"
                  onClick={() =>
                    canShareFiles([result])
                      ? shareFiles([result])
                      : downloadFile(result, result.name)
                  }
                >
                  {w.share}
                </button>
                <button
                  type="button"
                  className="pl"
                  onClick={() => downloadFile(result, result.name)}
                >
                  {w.again}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </Frame>
  );
}
