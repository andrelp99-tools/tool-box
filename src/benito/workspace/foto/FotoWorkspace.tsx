// BenitoTools: apri una o più foto e trovi tutte le modifiche in un'unica schermata.
import React, { useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { setCurrentTool } from '../../currentTool';
import { addToHistory, formatBytes } from '../../history';
import { canShareFiles, downloadFile, shareFiles } from '../../share';
import { takePendingFiles } from '../../sharedFiles';
import { Check, Color, Pick, Range, Seg, Text } from '../controls';
import { Frame } from '../Frame';
import { Ic, IconName } from '../icons';
import { fmt, useWt } from '../strings';
import { useDropFiles } from '../useDropFiles';
import {
  EditId,
  EDITS,
  exportPhoto,
  Format,
  FORMATS,
  freshOpts,
  Opts,
  render
} from './engine';

const it = {
  open: 'Apri una foto',
  hint: 'Anche più di una: le modifiche valgono per tutte.',
  bad: 'Non riesco ad aprire "{name}".',
  tools: {
    ruota: 'Ruota e rifletti',
    ritaglia: 'Ritaglia',
    misura: 'Ridimensiona',
    colori: 'Luce e colori',
    scritta: 'Scritta'
  } as Record<EditId, string>,
  turn: 'Ruota di 90°',
  fx: 'Rifletti in orizzontale',
  fy: 'Rifletti in verticale',
  ratio: 'Proporzioni',
  free: 'Libere',
  l: 'Sinistra',
  t: 'Sopra',
  r: 'Destra',
  b: 'Sotto',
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
  links: [
    'Togli sfondo',
    'Leggi testo (OCR)',
    'Sfoca volti',
    'Ritaglia per social',
    'Editor avanzato'
  ]
};
const en: typeof it = {
  open: 'Open a photo',
  hint: 'More than one is fine: edits apply to all.',
  bad: 'Cannot open "{name}".',
  tools: {
    ruota: 'Rotate and flip',
    ritaglia: 'Crop',
    misura: 'Resize',
    colori: 'Light and colour',
    scritta: 'Text'
  },
  turn: 'Rotate 90°',
  fx: 'Flip horizontally',
  fy: 'Flip vertically',
  ratio: 'Aspect ratio',
  free: 'Free',
  l: 'Left',
  t: 'Top',
  r: 'Right',
  b: 'Bottom',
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
  links: [
    'Remove background',
    'Read text (OCR)',
    'Blur faces',
    'Crop for social',
    'Advanced editor'
  ]
};
const PATHS = [
  'remove-background',
  'image-to-text',
  'proteggi-foto',
  'ritaglia-social',
  'editor'
];
const ICONS: Record<EditId, IconName> = {
  ruota: 'rotate-clockwise',
  ritaglia: 'crop',
  misura: 'arrows-exchange',
  colori: 'contrast-2',
  scritta: 'rubber-stamp'
};

interface Photo {
  file: File;
  img: ImageBitmap;
}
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
  label
}: {
  photo: Photo;
  opts: Opts;
  limit: number;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = render(photo.img, opts, limit);
    const el = ref.current!;
    el.width = c.width;
    el.height = c.height;
    el.getContext('2d')!.drawImage(c, 0, 0);
  }, [photo, opts, limit]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      style={{
        maxWidth: '100%',
        maxHeight: limit > 400 ? '62dvh' : 150,
        display: 'block',
        margin: '0 auto'
      }}
    />
  );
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
    const add: Photo[] = [];
    for (const file of files)
      try {
        add.push({ file, img: await createImageBitmap(file) });
      } catch {
        setError(fmt(x.bad, { name: file.name }));
      }
    setS((p) => ({ ...p, photos: [...p.photos, ...add] }));
  };
  useEffect(() => {
    setCurrentTool('image-generic', 'Foto');
    const f = takePendingFiles(['image/*']);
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
  const isOn = (id: EditId) =>
    JSON.stringify(opts[id]) !== JSON.stringify(freshOpts()[id]);
  const reset = (id: EditId) => {
    set(id, freshOpts()[id]);
    setSel(null);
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
  const share = async () => {
    const list = canShareFiles(result!.files) ? result!.files : [result!.file];
    if (canShareFiles(list)) await shareFiles(list);
    else downloadFile(result!.file, result!.file.name);
  };

  const panel = (id: EditId) => {
    if (id === 'ruota')
      return (
        <>
          <div className="row">
            <button
              type="button"
              className="pl"
              onClick={() => set('ruota', { rot: (opts.ruota.rot + 90) % 360 })}
            >
              {x.turn}
            </button>
          </div>
          <Check
            label={x.fx}
            value={opts.ruota.flipX}
            onChange={(flipX) => set('ruota', { flipX })}
          />
          <Check
            label={x.fy}
            value={opts.ruota.flipY}
            onChange={(flipY) => set('ruota', { flipY })}
          />
        </>
      );
    if (id === 'ritaglia')
      return (
        <>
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
            onChange={(ratio) => set('ritaglia', { ratio })}
          />
          {(['l', 'r', 't', 'b'] as const).map((k) => (
            <Range
              key={k}
              label={x[k]}
              value={opts.ritaglia[k]}
              min={0}
              max={49}
              unit="%"
              onChange={(v) => set('ritaglia', { [k]: v })}
            />
          ))}
        </>
      );
    if (id === 'misura')
      return (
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
        accept="image/*"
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
              <h2>{x.open}</h2>
              <span>{x.hint}</span>
            </button>
          ) : (
            <>
              <Preview
                photo={now}
                opts={opts}
                limit={1200}
                label={now.file.name}
              />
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
          <h2 style={{ marginTop: 20 }}>{x.more}</h2>
          <div className="seg">
            {PATHS.map((p, i) => (
              <Link key={p} className="pl" to={`/image-generic/${p}`}>
                {x.links[i]}
              </Link>
            ))}
          </div>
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
            <div role="status">
              <p className="msg">
                {fmt(w.saved, {
                  name: result.file.name,
                  size: formatBytes(result.file.size)
                })}
              </p>
              <div className="row">
                <button type="button" className="pl" onClick={share}>
                  {w.share}
                </button>
                <button
                  type="button"
                  className="pl"
                  onClick={() => downloadFile(result.file, result.file.name)}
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
