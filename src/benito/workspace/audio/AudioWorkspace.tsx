// BenitoTools: apri uno o più audio e trovi tutte le modifiche in un'unica schermata.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useSearchParams } from 'react-router-dom';
import { setCurrentTool } from '../../currentTool';
import { addToHistory } from '../../history';
import { downloadFile } from '../../share';
import { takePendingFiles } from '../../sharedFiles';
import { Check, Range } from '../controls';
import { Frame } from '../Frame';
import { Ic, IconName } from '../icons';
import { More } from '../More';
import { Result } from '../Result';
import { fmt, useWt } from '../strings';
import { useDropFiles } from '../useDropFiles';
import {
  Clip,
  cutOf,
  Edits,
  exportAudio,
  Format,
  FORMATS,
  lengthOf,
  NO_EDITS,
  openClip,
  peaksOf,
  render,
  totalOf,
  toWav
} from './engine';
import { useAt } from './strings';

const ACCEPT = ['audio/*', 'video/*', '.opus', '.m4a', '.flac', '.mkv'];

// Il lavoro resta in memoria se si passa a un'altra pagina dell'app e si torna.
let kept: { clips: Clip[]; e: Edits; format: Format } | null = null;
const TOOLS: [string, IconName, (keyof Edits)[]][] = [
  ['taglia', 'scissors', ['start', 'end']],
  ['volume', 'volume', ['volume', 'normalize']],
  ['sfuma', 'ease-in-out', ['fadeIn', 'fadeOut']],
  ['velocita', 'gauge', ['speed', 'keepPitch']],
  ['ripeti', 'repeat', ['loops']]
];

const time = (s: number) =>
  `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export default function AudioWorkspace() {
  const wt = useWt();
  const w = wt.pdf;
  const at = useAt();
  const [params, setParams] = useSearchParams();
  const [clips, setClips] = useState<Clip[]>(kept?.clips ?? []);
  const [e, setE] = useState<Edits>(kept?.e ?? NO_EDITS);
  const [sel, setSel] = useState<string | null>(null);
  const [format, setFormat] = useState<Format>(kept?.format ?? 'mp3');
  const [stage, setStage] = useState('');
  const [error, setError] = useState('');
  const [failed, setFailed] = useState('');
  const [result, setResult] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const has = clips.length > 0;
  const busy = !!stage;
  const total = totalOf(clips);
  const [from, to] = cutOf(total, e);
  const peaks = useMemo(() => (has ? peaksOf(clips, 160) : []), [clips, has]);

  useEffect(() => setCurrentTool('audio', 'Audio'), []);
  useEffect(() => {
    kept = { clips, e, format };
  }, [clips, e, format]);
  // ogni modifica rende vecchi il risultato e l'ascolto
  useEffect(() => {
    setResult(null);
    setUrl('');
  }, [clips, e, format]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const open = async (files: File[]) => {
    setError('');
    setStage(w.opening);
    const good: Clip[] = [];
    for (const f of files)
      try {
        good.push(await openClip(f));
      } catch (err) {
        console.error(err);
        setError(fmt(at.bad, { name: f.name }));
      }
    setStage('');
    if (good.length) setClips((p) => [...p, ...good]);
  };
  useEffect(() => {
    const m = params.get('m');
    if (TOOLS.some(([id]) => id === m)) {
      setSel(m);
      setParams({}, { replace: true });
    }
    const files = takePendingFiles(ACCEPT);
    if (files.length) {
      setClips([]);
      setE(NO_EDITS);
      open(files);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const drop = useDropFiles((f) => !busy && open(f));

  const set = (v: Partial<Edits>) => setE((p) => ({ ...p, ...v }));
  // "mantieni il tono" da solo non cambia niente
  const isOn = (keys: (keyof Edits)[]) =>
    keys.some((k) => k !== 'keepPitch' && e[k] !== NO_EDITS[k]);
  const reset = (keys: (keyof Edits)[]) =>
    set(Object.fromEntries(keys.map((k) => [k, NO_EDITS[k]])));
  const swap = (i: number, j: number) =>
    setClips((p) => {
      const q = [...p];
      [q[i], q[j]] = [q[j], q[i]];
      return q;
    });

  const run = async (job: () => Promise<void>) => {
    setFailed('');
    setStage(at.working);
    try {
      await job();
    } catch (err) {
      console.error(err);
      setFailed(fmt(w.error, { msg: (err as Error).message }));
    } finally {
      setStage('');
    }
  };
  const listen = () =>
    run(async () => setUrl(URL.createObjectURL(toWav(await render(clips, e)))));
  const save = () =>
    run(async () => {
      const file = await exportAudio(clips, e, format, (p) =>
        setStage(`${w.stage.convert} ${Math.round(p * 100)}%`)
      );
      downloadFile(file, file.name);
      addToHistory(file);
      setResult(file);
    });

  const panel = (id: string) => {
    if (id === 'taglia')
      return (
        <>
          <Range
            label={at.start}
            value={Number(from.toFixed(1))}
            min={0}
            max={Number(total.toFixed(1))}
            step={0.1}
            unit=" s"
            onChange={(start) => set({ start })}
          />
          <Range
            label={at.end}
            value={Number(to.toFixed(1))}
            min={0}
            max={Number(total.toFixed(1))}
            step={0.1}
            unit=" s"
            onChange={(end) => set({ end: end >= total - 0.05 ? null : end })}
          />
        </>
      );
    if (id === 'volume')
      return (
        <>
          <Range
            label={at.volume}
            value={e.volume}
            min={0}
            max={300}
            step={5}
            unit="%"
            onChange={(volume) => set({ volume })}
          />
          <Check
            label={at.normalize}
            value={e.normalize}
            onChange={(normalize) => set({ normalize })}
          />
        </>
      );
    if (id === 'sfuma')
      return (
        <>
          <Range
            label={at.fadeIn}
            value={e.fadeIn}
            min={0}
            max={10}
            step={0.5}
            unit=" s"
            onChange={(fadeIn) => set({ fadeIn })}
          />
          <Range
            label={at.fadeOut}
            value={e.fadeOut}
            min={0}
            max={10}
            step={0.5}
            unit=" s"
            onChange={(fadeOut) => set({ fadeOut })}
          />
        </>
      );
    if (id === 'velocita')
      return (
        <>
          <Range
            label={at.speed}
            value={e.speed}
            min={0.5}
            max={2}
            step={0.05}
            unit="×"
            onChange={(speed) => set({ speed })}
          />
          <Check
            label={at.keepPitch}
            value={e.keepPitch}
            onChange={(keepPitch) => set({ keepPitch })}
          />
        </>
      );
    return (
      <Range
        label={at.loops}
        value={e.loops}
        min={1}
        max={10}
        onChange={(loops) => set({ loops })}
      />
    );
  };

  return (
    <Frame kind="audio" className="bench">
      <Helmet title="Audio - BenitoTools" />
      <input
        ref={input}
        hidden
        multiple
        type="file"
        accept={ACCEPT.join(',')}
        onChange={(ev) => {
          const files = [...(ev.target.files ?? [])];
          ev.target.value = '';
          if (files.length) open(files);
        }}
      />
      <section className="stage" {...drop.props}>
        {has && (
          <div className="fname">
            <h1>{clips[0].name}</h1>
            <span>{fmt(at.length, { t: time(lengthOf(total, e)) })}</span>
            <button
              type="button"
              className="sbtn"
              disabled={busy}
              aria-label={w.close}
              title={w.close}
              onClick={() => {
                const edited =
                  clips.length > 1 || TOOLS.some((t) => isOn(t[2]));
                if (edited && !result && !window.confirm(at.closeConfirm))
                  return;
                setClips([]);
                setE(NO_EDITS);
                setSel(null);
              }}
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
          {!has ? (
            <button
              type="button"
              className={`openbox ${drop.over ? 'over' : ''}`}
              disabled={busy}
              onClick={() => input.current!.click()}
            >
              <Ic n="upload" />
              <h2>{busy ? stage : at.openTitle}</h2>
              <span>{at.openHint}</span>
            </button>
          ) : (
            <div className="wave">
              <svg
                viewBox={`0 0 ${peaks.length * 4} 100`}
                preserveAspectRatio="none"
                aria-hidden
                style={{ width: '100%', height: 180, display: 'block' }}
              >
                {peaks.map((p, i) => {
                  const t = ((i + 0.5) / peaks.length) * total;
                  const h = Math.max(2, p * 96);
                  return (
                    <rect
                      key={i}
                      x={i * 4}
                      y={50 - h / 2}
                      width={2.5}
                      height={h}
                      fill="currentColor"
                      opacity={t >= from && t <= to ? 1 : 0.25}
                    />
                  );
                })}
              </svg>
              {clips.map((c, i) => (
                <div className="clip" key={c.id}>
                  <span>
                    {i + 1}. {c.name} ({time(c.buf.duration)})
                  </span>
                  <button
                    type="button"
                    className="sbtn"
                    aria-label={`${at.up}: ${c.name}`}
                    disabled={busy || !i}
                    onClick={() => swap(i, i - 1)}
                  >
                    <Ic n="arrow-left" />
                  </button>
                  <button
                    type="button"
                    className="sbtn"
                    aria-label={`${at.down}: ${c.name}`}
                    disabled={busy || i === clips.length - 1}
                    onClick={() => swap(i, i + 1)}
                  >
                    <Ic n="arrow-right" />
                  </button>
                  <button
                    type="button"
                    className="sbtn"
                    aria-label={fmt(w.remove, { name: c.name })}
                    disabled={busy || clips.length === 1}
                    onClick={() =>
                      setClips((p) => p.filter((x) => x.id !== c.id))
                    }
                  >
                    <Ic n="trash" />
                  </button>
                </div>
              ))}
              <div className="clip" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="sbtn"
                  disabled={busy}
                  onClick={() => input.current!.click()}
                >
                  <Ic n="plus" />
                  {at.add}
                </button>
                <button
                  type="button"
                  className="sbtn"
                  disabled={busy}
                  onClick={listen}
                >
                  <Ic n="player-play" />
                  {at.listen}
                </button>
              </div>
              {url && (
                <audio controls autoPlay src={url} style={{ width: '100%' }} />
              )}
            </div>
          )}
        </div>
        {has && (
          <div className="doneb">
            {TOOLS.some((t) => isOn(t[2])) ? (
              TOOLS.filter((t) => isOn(t[2])).map(([id, , keys]) => (
                <button
                  type="button"
                  key={id}
                  disabled={busy}
                  aria-label={fmt(w.remove, { name: at.tools[id][0] })}
                  onClick={() => reset(keys)}
                >
                  {at.tools[id][0]}
                  <Ic n="x" />
                </button>
              ))
            ) : (
              <p>{at.hint}</p>
            )}
          </div>
        )}
      </section>
      <section className="side">
        <div className="tools">
          <h2>{w.edits}</h2>
          <div className="kgrid">
            {TOOLS.map(([id, icon, keys]) => {
              const isOpen = has && sel === id;
              return (
                <React.Fragment key={id}>
                  <button
                    type="button"
                    className={`k ${isOn(keys) ? 'ok' : ''}`}
                    aria-expanded={isOpen}
                    disabled={!has || busy}
                    onClick={() => setSel(isOpen ? null : id)}
                  >
                    <Ic n={icon} />
                    {at.tools[id][0]}
                  </button>
                  {isOpen && (
                    <div className="opt">
                      <h3>{at.tools[id][0]}</h3>
                      {at.tools[id][1] && <p>{at.tools[id][1]}</p>}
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
                          onClick={() => {
                            reset(keys);
                            setSel(null);
                          }}
                        >
                          {w.off}
                        </button>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
          <More
            kind="audio"
            links={at.links}
            getFiles={() => clips.map((c) => c.file)}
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
                disabled={busy}
                onClick={() => setFormat(f)}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="go"
            disabled={!has || busy}
            onClick={save}
          >
            <Ic n="download" />
            {fmt(w.save, { f: format.toUpperCase() })}
          </button>
          {stage && (
            <p className="msg" role="status">
              {stage}
            </p>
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
