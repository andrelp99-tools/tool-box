// BenitoTools: apri una o più foto e trovi tutte le modifiche in un'unica schermata.
import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { setCurrentTool } from '../../currentTool';
import { addToHistory } from '../../history';
import { downloadFile, shareFiles, toStickerSource } from '../../share';
import { useBt } from '../../strings';
import { takePendingFiles } from '../../sharedFiles';
import { Check, Color, Pick, Range, Seg, Text } from '../controls';
import { fitRatio, FULL, ratioOf } from '../crop';
import { CropBox } from '../CropBox';
import { Frame } from '../Frame';
import { Ic, IconName } from '../icons';
import { More } from '../More';
import { Result } from '../Result';
import { fmt, useWt } from '../strings';
import { useDropFiles } from '../useDropFiles';
import {
  cutOut,
  EditId,
  EDITS,
  exportPhoto,
  flip,
  Format,
  FORMATS,
  freshOpts,
  openPhoto,
  Opts,
  Photo,
  render,
  turnedSize,
  turnRight
} from './engine';

const it = {
  open: 'Apri una foto',
  hint: 'Anche più di una: le modifiche valgono per tutte.',
  edits: 'Scegli le modifiche: si applicano tutte quando salvi.',
  bad: 'Non riesco ad aprire "{name}".',
  tools: {
    ruota: 'Ruota e rifletti',
    ritaglia: 'Ritaglia',
    misura: 'Ridimensiona',
    colori: 'Luce e colori',
    scritta: 'Scritta',
    comprimi: 'Comprimi',
    sfondo: 'Togli sfondo'
  } as Record<EditId, string>,
  turn: 'Ruota di 90°',
  fx: 'Rifletti in orizzontale',
  fy: 'Rifletti in verticale',
  ratio: 'Proporzioni',
  free: 'Libere',
  box: 'Riquadro di ritaglio',
  boxHint: 'Trascina il riquadro o i suoi angoli sulla foto.',
  round: 'Cerchio (salva in PNG o WebP)',
  custom: 'Altra misura in pixel',
  smaller: 'Le foto già più piccole restano come sono.',
  kb: 'Peso massimo per foto',
  noKb: 'Nessuno',
  kbHint: 'Abbasso qualità e misure solo quanto serve.',
  bgHint:
    'Al primo uso scarica il motore da internet, poi lavora sul dispositivo. Vale per la foto che vedi.',
  bgGo: 'Togli sfondo',
  bgLoad: 'Scarico il motore… {p}%',
  bgBusy: 'Tolgo lo sfondo…',
  bgBack: 'Rimetti lo sfondo',
  bgFail: 'Sfondo non tolto. Serve internet la prima volta. ({msg})',
  drop: 'Togli questa foto',
  max: 'Lato lungo massimo',
  orig: 'Originale',
  lum: 'Luminosità',
  con: 'Contrasto',
  sat: 'Saturazione',
  bn: 'Bianco e nero',
  text: 'Testo',
  size: 'Dimensione',
  alpha: 'Opacità',
  color: 'Colore',
  pos: 'Posizione',
  places: [
    ['br', 'In basso a destra'],
    ['bl', 'In basso a sinistra'],
    ['c', 'Centro'],
    ['tr', 'In alto a destra'],
    ['tl', 'In alto a sinistra']
  ] as [string, string][],
  q: 'Qualità',
  meta: 'Il file salvato non contiene posizione GPS né altri dati nascosti.',
  more: 'Altri strumenti',
  photo: 'Foto',
  saving: 'Salvo {i} di {n}…',
  links: {
    'image-generic/image-to-text': 'Leggi testo (OCR)',
    'image-generic/proteggi-foto': 'Sfoca volti',
    'image-generic/ritaglia-social': 'Ritaglia per social',
    'image-generic/editor': 'Editor avanzato',
    'image-generic/palette': 'Palette colori',
    'image-generic/leggi-qr': 'Leggi QR'
  }
};
const en: typeof it = {
  open: 'Open a photo',
  hint: 'More than one is fine: edits apply to all.',
  edits: 'Choose the edits: they all apply when you save.',
  bad: 'Cannot open "{name}".',
  tools: {
    ruota: 'Rotate and flip',
    ritaglia: 'Crop',
    misura: 'Resize',
    colori: 'Light and colour',
    scritta: 'Text',
    comprimi: 'Compress',
    sfondo: 'Remove background'
  },
  turn: 'Rotate 90°',
  fx: 'Flip horizontally',
  fy: 'Flip vertically',
  ratio: 'Aspect ratio',
  free: 'Free',
  box: 'Crop box',
  boxHint: 'Drag the box or its corners on the photo.',
  round: 'Circle (save as PNG or WebP)',
  custom: 'Other size in pixels',
  smaller: 'Photos that are already smaller stay as they are.',
  kb: 'Maximum weight per photo',
  noKb: 'None',
  kbHint: 'Quality and size go down only as much as needed.',
  bgHint:
    'The first time it downloads the engine, then it works on the device. It applies to the photo you see.',
  bgGo: 'Remove background',
  bgLoad: 'Downloading the engine… {p}%',
  bgBusy: 'Removing the background…',
  bgBack: 'Put the background back',
  bgFail: 'Background not removed. The first time needs internet. ({msg})',
  drop: 'Remove this photo',
  max: 'Longest side',
  orig: 'Original',
  lum: 'Brightness',
  con: 'Contrast',
  sat: 'Saturation',
  bn: 'Black and white',
  text: 'Text',
  size: 'Size',
  alpha: 'Opacity',
  color: 'Colour',
  pos: 'Position',
  places: [
    ['br', 'Bottom right'],
    ['bl', 'Bottom left'],
    ['c', 'Centre'],
    ['tr', 'Top right'],
    ['tl', 'Top left']
  ],
  q: 'Quality',
  meta: 'The saved file has no GPS position or other hidden data.',
  more: 'More tools',
  photo: 'Photo',
  saving: 'Saving {i} of {n}…',
  links: {
    'image-generic/image-to-text': 'Read text (OCR)',
    'image-generic/proteggi-foto': 'Blur faces',
    'image-generic/ritaglia-social': 'Crop for social',
    'image-generic/editor': 'Advanced editor',
    'image-generic/palette': 'Color palette',
    'image-generic/leggi-qr': 'Read QR'
  }
};
const ICONS: Record<EditId, IconName> = {
  ruota: 'rotate-clockwise',
  ritaglia: 'crop',
  misura: 'dimensions',
  colori: 'adjustments',
  scritta: 'typography',
  comprimi: 'file-zip',
  sfondo: 'background'
};

const ACCEPT = ['image/*', '.heic', '.heif', '.tif', '.tiff', '.avif'];
interface Kept {
  photos: Photo[];
  opts: Opts;
  format: Format;
  quality: number;
}
let kept: Kept | null = null;

function Preview({
  photo,
  opts,
  limit,
  whole = false,
  label
}: {
  photo: Photo;
  opts: Opts;
  limit: number;
  whole?: boolean;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = render(photo.small, opts, { limit, whole });
    const el = ref.current!;
    el.width = c.width;
    el.height = c.height;
    el.getContext('2d')!.drawImage(c, 0, 0);
  }, [photo, opts, limit, whole]);
  return <canvas ref={ref} role="img" aria-label={label} />;
}

export default function FotoWorkspace() {
  const wt = useWt();
  const w = wt.pdf;
  const x = useTranslation().i18n.language?.startsWith('en') ? en : it;
  const [s, setS] = useState<Kept>(
    () => kept ?? { photos: [], opts: freshOpts(), format: 'jpg', quality: 90 }
  );
  const [sel, setSel] = useState<EditId | null>(null);
  const [cur, setCur] = useState(0);
  const bt = useBt();
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const [stage, setStage] = useState('');
  const [result, setResult] = useState<{ file: File; files: File[] } | null>(
    null
  );
  const input = useRef<HTMLInputElement>(null);
  const { photos, opts } = s;
  const has = photos.length > 0;
  const busy = !!stage;
  const now = photos[cur] ?? photos[0];
  useEffect(() => {
    kept = s;
  }, [s]);

  const openFiles = async (files: File[]) => {
    setError('');
    setResult(null);
    setStage(w.opening);
    const add: Photo[] = [];
    for (const file of files)
      try {
        add.push(await openPhoto(file));
      } catch (e) {
        console.error(e);
        setError(fmt(x.bad, { name: file.name }));
      }
    setStage('');
    setS((p) => ({ ...p, photos: [...p.photos, ...add] }));
  };
  useEffect(() => {
    setCurrentTool('image-generic', 'Foto');
    const f = takePendingFiles(ACCEPT);
    const m = params.get('m') as EditId;
    if (EDITS.includes(m)) {
      setSel(m);
      setParams({}, { replace: true });
    }
    if (f.length) {
      setS((p) => ({ ...p, photos: [], opts: freshOpts() }));
      openFiles(f);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const drop = useDropFiles(openFiles);
  const set = <K extends EditId>(id: K, v: Partial<Opts[K]>) => {
    setResult(null);
    setS((p) => ({ ...p, opts: { ...p.opts, [id]: { ...p.opts[id], ...v } } }));
  };
  const change = (f: (o: Opts) => Opts) => {
    setResult(null);
    setS((p) => ({ ...p, opts: f(p.opts) }));
  };
  const isOn = (id: EditId) =>
    id === 'sfondo'
      ? photos.some((p) => p.before)
      : JSON.stringify(opts[id]) !== JSON.stringify(freshOpts()[id]);
  const swap = (old: Photo, next: Photo) => {
    setResult(null);
    setS((p) => ({
      ...p,
      photos: p.photos.map((q) => (q === old ? next : q))
    }));
  };
  const restore = (p: Photo) => {
    if (p.before) swap(p, { file: p.file, ...p.before });
  };
  const cut = async () => {
    setError('');
    setStage(x.bgBusy);
    try {
      swap(
        now,
        await cutOut(now, (d) =>
          setStage(d < 1 ? fmt(x.bgLoad, { p: Math.round(d * 100) }) : x.bgBusy)
        )
      );
      // il JPG riempirebbe di bianco la parte tolta
      setS((p) => (p.format === 'jpg' ? { ...p, format: 'png' } : p));
    } catch (e) {
      console.error(e);
      setError(fmt(x.bgFail, { msg: (e as Error).message }));
    } finally {
      setStage('');
    }
  };
  const reset = (id: EditId) => {
    if (id === 'sfondo') photos.forEach(restore);
    else if (id === 'ruota')
      // il ritaglio era sulla foto girata: da dritta non varrebbe più
      change((o) => ({
        ...o,
        ruota: freshOpts().ruota,
        ritaglia: isOn('ruota') ? freshOpts().ritaglia : o.ritaglia
      }));
    else set(id, freshOpts()[id]);
    setSel(null);
  };
  const dropPhoto = () => {
    setResult(null);
    setS((p) => ({ ...p, photos: p.photos.filter((q) => q !== now) }));
    setCur(0);
  };
  const close = () => {
    if (EDITS.some(isOn) && !result && !window.confirm(w.closeConfirm)) return;
    setS((p) => ({ ...p, photos: [], opts: freshOpts() }));
    setResult(null);
    setSel(null);
    setCur(0);
  };

  const save = async () => {
    setError('');
    setResult(null);
    try {
      const files: File[] = [];
      const names = new Set<string>();
      for (const [i, p] of photos.entries()) {
        setStage(fmt(x.saving, { i: i + 1, n: photos.length }));
        let f = await exportPhoto(p.file, p.img, opts, s.format, s.quality);
        if (names.has(f.name))
          f = new File([f], `${i + 1}-${f.name}`, { type: f.type });
        names.add(f.name);
        files.push(f);
      }
      let file = files[0];
      if (files.length > 1) {
        const { default: JSZip } = await import('jszip');
        const z = new JSZip();
        files.forEach((f) => z.file(f.name, f));
        file = new File(
          [await z.generateAsync({ type: 'blob' })],
          'foto-modificate.zip',
          { type: 'application/zip' }
        );
      }
      downloadFile(file, file.name);
      addToHistory(file);
      setResult({ file, files });
    } catch (e) {
      setError(fmt(w.error, { msg: (e as Error).message }));
    } finally {
      setStage('');
    }
  };
  const sticker = async () =>
    shareFiles(await Promise.all(result!.files.map(toStickerSource)));
  const cropping = sel === 'ritaglia';
  const [W, H] = now ? turnedSize(now.img, opts) : [1, 1];
  const ratio = ratioOf(opts.ritaglia.ratio);
  const area = fitRatio(
    cropping ? FULL : opts.ritaglia.rect,
    cropping ? 0 : ratio,
    W,
    H
  );
  /** larghezza / altezza di quello che si vede */
  const shown = (area.w * W) / (area.h * H);

  const panel = (id: EditId) => {
    if (id === 'ruota')
      return (
        <>
          <div className="row">
            <button
              type="button"
              className="pl"
              onClick={() => change(turnRight)}
            >
              {x.turn}
            </button>
          </div>
          <Check
            label={x.fx}
            value={opts.ruota.flipX}
            onChange={() => change((o) => flip(o, 'x'))}
          />
          <Check
            label={x.fy}
            value={opts.ruota.flipY}
            onChange={() => change((o) => flip(o, 'y'))}
          />
        </>
      );
    if (id === 'ritaglia')
      return (
        <>
          <p>{x.boxHint}</p>
          <Seg
            label={x.ratio}
            value={opts.ritaglia.ratio}
            options={[
              ['', x.free],
              ['1:1', '1:1'],
              ['4:3', '4:3'],
              ['3:4', '3:4'],
              ['16:9', '16:9'],
              ['9:16', '9:16'],
              ['4:5', '4:5']
            ]}
            onChange={(v) =>
              set('ritaglia', {
                ratio: v,
                rect: fitRatio(v ? FULL : opts.ritaglia.rect, ratioOf(v), W, H)
              })
            }
          />
          <Check
            label={x.round}
            value={opts.ritaglia.round}
            onChange={(round) => {
              set('ritaglia', { round });
              if (round && s.format === 'jpg')
                setS((p) => ({ ...p, format: 'png' }));
            }}
          />
        </>
      );
    if (id === 'misura')
      return (
        <>
          <Seg
            label={x.max}
            value={opts.misura.max}
            options={[
              [0, x.orig],
              [3000, '3000 px'],
              [1920, '1920 px'],
              [1280, '1280 px'],
              [800, '800 px'],
              [512, '512 px']
            ]}
            onChange={(max) => set('misura', { max })}
          />
          <Text
            label={x.custom}
            type="number"
            value={opts.misura.max ? String(opts.misura.max) : ''}
            hint={x.smaller}
            onChange={(v) =>
              set('misura', {
                max: Math.min(20000, Math.max(0, Math.round(Number(v) || 0)))
              })
            }
          />
        </>
      );
    if (id === 'comprimi')
      return (
        <>
          <Seg
            label={x.kb}
            value={opts.comprimi.kb}
            options={[
              [0, x.noKb],
              [200, '200 KB'],
              [500, '500 KB'],
              [1024, '1 MB'],
              [2048, '2 MB']
            ]}
            onChange={(kb) => set('comprimi', { kb })}
          />
          <p>{x.kbHint}</p>
        </>
      );
    if (id === 'sfondo')
      return (
        <>
          <p>{x.bgHint}</p>
          <div className="row">
            <button
              type="button"
              className="pl"
              disabled={busy}
              onClick={() => (now.before ? restore(now) : cut())}
            >
              {busy ? stage : now.before ? x.bgBack : x.bgGo}
            </button>
          </div>
        </>
      );
    if (id === 'colori')
      return (
        <>
          <Range
            label={x.lum}
            value={opts.colori.lum}
            min={20}
            max={200}
            unit="%"
            onChange={(lum) => set('colori', { lum })}
          />
          <Range
            label={x.con}
            value={opts.colori.con}
            min={20}
            max={200}
            unit="%"
            onChange={(con) => set('colori', { con })}
          />
          <Range
            label={x.sat}
            value={opts.colori.sat}
            min={0}
            max={200}
            unit="%"
            onChange={(sat) => set('colori', { sat })}
          />
          <Check
            label={x.bn}
            value={opts.colori.bn}
            onChange={(bn) => set('colori', { bn })}
          />
        </>
      );
    return (
      <>
        <Text
          label={x.text}
          value={opts.scritta.text}
          onChange={(text) => set('scritta', { text })}
        />
        <Range
          label={x.size}
          value={opts.scritta.size}
          min={2}
          max={30}
          unit="%"
          onChange={(size) => set('scritta', { size })}
        />
        <Range
          label={x.alpha}
          value={opts.scritta.alpha}
          min={10}
          max={100}
          unit="%"
          onChange={(alpha) => set('scritta', { alpha })}
        />
        <Pick
          label={x.pos}
          value={opts.scritta.pos}
          options={x.places}
          onChange={(pos) => set('scritta', { pos })}
        />
        <Color
          label={x.color}
          value={opts.scritta.color}
          onChange={(color) => set('scritta', { color })}
        />
      </>
    );
  };

  return (
    <Frame kind="foto" className="bench">
      <Helmet title={`${wt.kinds.foto[0]} - BenitoTools`} />
      <input
        ref={input}
        hidden
        multiple
        type="file"
        accept={ACCEPT.join(',')}
        onChange={(e) => {
          const f = [...(e.target.files ?? [])];
          e.target.value = '';
          if (f.length) openFiles(f);
        }}
      />
      <section className="stage" {...drop.props}>
        {has && (
          <div className="fname">
            <h1>{now.file.name}</h1>
            <span>
              {cur + 1} / {photos.length}
            </span>
            {photos.length > 1 && (
              <button
                type="button"
                className="sbtn"
                disabled={busy}
                onClick={dropPhoto}
                aria-label={x.drop}
                title={x.drop}
              >
                <Ic n="trash" />
              </button>
            )}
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
          {!has ? (
            <button
              type="button"
              className={`openbox ${drop.over ? 'over' : ''}`}
              onClick={() => input.current!.click()}
            >
              <Ic n="upload" />
              <h2>{stage || x.open}</h2>
              <span>{x.hint}</span>
            </button>
          ) : (
            <>
              <div
                className={`frame ${
                  now.before || opts.ritaglia.round ? 'checker' : ''
                }`}
                style={{ width: `min(100%, calc(58dvh * ${shown}))` }}
              >
                <Preview
                  photo={now}
                  opts={opts}
                  limit={1400}
                  whole={cropping}
                  label={now.file.name}
                />
                {cropping && (
                  <CropBox
                    rect={fitRatio(opts.ritaglia.rect, ratio, W, H)}
                    ratio={ratio}
                    W={W}
                    H={H}
                    round={opts.ritaglia.round}
                    label={x.box}
                    onChange={(rect) => set('ritaglia', { rect })}
                  />
                )}
              </div>
              <div className="pages" style={{ marginTop: 16 }}>
                {photos.length > 1 &&
                  photos.map((p, i) => (
                    <button
                      type="button"
                      className="pg"
                      key={i}
                      aria-pressed={i === cur}
                      aria-label={`${x.photo} ${i + 1}`}
                      onClick={() => setCur(i)}
                    >
                      <Preview photo={p} opts={opts} limit={300} label="" />
                      <small>{i + 1}</small>
                    </button>
                  ))}
                <button
                  type="button"
                  className="add"
                  disabled={busy}
                  onClick={() => input.current!.click()}
                >
                  <Ic n="plus" />
                  {w.addFile}
                </button>
              </div>
            </>
          )}
        </div>
        {has && (
          <div className="doneb">
            {EDITS.some(isOn) ? (
              EDITS.filter(isOn).map((id) => (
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
              <p>{x.edits}</p>
            )}
          </div>
        )}
      </section>
      <section className="side">
        <div className="tools">
          <h2>{w.edits}</h2>
          <div className="kgrid">
            {EDITS.map((id) => (
              <React.Fragment key={id}>
                <button
                  type="button"
                  className={`k ${isOn(id) ? 'ok' : ''}`}
                  aria-expanded={has && sel === id}
                  disabled={!has || busy}
                  onClick={() => setSel(sel === id ? null : id)}
                >
                  <Ic n={ICONS[id]} />
                  {x.tools[id]}
                </button>
                {has && sel === id && (
                  <div className="opt">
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
            kind="foto"
            links={x.links}
            getFiles={() => photos.map((p) => p.file)}
          />
        </div>
        <div className="save">
          <h2>{w.saveAs}</h2>
          <div className="seg fmts" role="group" aria-label={w.saveAs}>
            {FORMATS.map((f) => (
              <button
                type="button"
                key={f}
                aria-pressed={f === s.format}
                disabled={busy}
                onClick={() => {
                  setResult(null);
                  setS((p) => ({ ...p, format: f }));
                }}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>
          {s.format !== 'png' && (
            <Range
              label={x.q}
              value={s.quality}
              min={30}
              max={100}
              unit="%"
              onChange={(quality) => {
                setResult(null);
                setS((p) => ({ ...p, quality }));
              }}
            />
          )}
          <button
            type="button"
            className="go"
            disabled={!has || busy}
            onClick={save}
          >
            <Ic n="download" />
            {fmt(w.save, { f: s.format.toUpperCase() })}
          </button>
          <p className="msg" role="status">
            {stage || x.meta}
          </p>
          {result && (
            <Result file={result.file} files={result.files}>
              <button type="button" className="pl" onClick={sticker}>
                {bt.result.sticker}
              </button>
            </Result>
          )}
        </div>
      </section>
    </Frame>
  );
}
