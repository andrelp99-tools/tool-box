// BenitoTools: opzioni di ogni modifica della schermata PDF.
import React, { useEffect, useState } from 'react';
import { usePt } from '../../pdf/strings';
import { useBt } from '../../strings';
import { SignaturePad, typedSignature } from '../../tools/pdf/sign';
import { Check, Color, Pick, Range, Seg, Text } from '../controls';
import { fmt, useWt } from '../strings';
import { Field, readMetadata } from './engine';
import { Opts, State, ToolId } from './state';

export interface PanelProps {
  s: State;
  setOpts: <K extends keyof Opts>(id: K, v: Partial<Opts[K]>) => void;
  setFields: (f: Field[]) => void;
  /** firma pronta: la mette sulla pagina se non c'è ancora */
  onSignature: (img: string | null, ratio: number) => void;
}

export function Panel({ id, ...p }: PanelProps & { id: ToolId }) {
  const P = PANELS[id];
  return P ? <P {...p} /> : null;
}

const PRESETS = [
  'COPIA',
  'BOZZA',
  'RISERVATO',
  'APPROVATO',
  'PAGATO',
  'ANNULLATO'
];

function Firma({ s, setOpts, onSignature }: PanelProps) {
  const pt = usePt();
  const o = s.opts.firma;
  const [how, setHow] = useState<'draw' | 'type' | 'image'>(
    o.name ? 'type' : 'draw'
  );

  const use = (url: string | null) => {
    if (!url) return onSignature(null, 3);
    const img = new Image();
    img.onload = () => onSignature(url, img.width / img.height);
    img.src = url;
  };
  const type = (name: string, color: string) => {
    setOpts('firma', { name, color });
    if (name.trim()) typedSignature(name, color).then(use);
    else use(null);
  };
  const fromFile = async (f?: File) => {
    if (!f) return;
    const bmp = await createImageBitmap(f);
    const c = document.createElement('canvas');
    c.width = bmp.width;
    c.height = bmp.height;
    c.getContext('2d')!.drawImage(bmp, 0, 0);
    use(c.toDataURL('image/png'));
  };
  const last = o.places[o.places.length - 1];
  return (
    <>
      <Seg
        value={how}
        onChange={setHow}
        options={[
          ['draw', pt.sign.draw],
          ['type', pt.sign.type],
          ['image', pt.sign.image]
        ]}
      />
      {how === 'draw' && <SignaturePad color={o.color} onChange={use} />}
      {how === 'type' && (
        <Text
          label={pt.sign.yourName}
          value={o.name}
          onChange={(v) => type(v, o.color)}
        />
      )}
      {how === 'image' && (
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label={pt.sign.image}
          onChange={(e) => fromFile(e.target.files?.[0])}
        />
      )}
      {how !== 'image' && (
        <Color
          label={pt.sign.color}
          value={o.color}
          onChange={(color) =>
            how === 'type' ? type(o.name, color) : setOpts('firma', { color })
          }
        />
      )}
      {last && (
        <>
          <Range
            label={pt.sign.size}
            value={Math.round(last.w * 100)}
            min={8}
            max={80}
            unit="%"
            onChange={(v) =>
              setOpts('firma', {
                places: o.places.map((q) =>
                  q === last
                    ? { ...q, w: v / 100, x: Math.min(q.x, 1 - v / 100) }
                    : q
                )
              })
            }
          />
          <Check
            label={pt.sign.date}
            value={o.date}
            onChange={(date) => setOpts('firma', { date })}
          />
          {o.places.length > 1 && (
            <button
              type="button"
              className="pl"
              onClick={() =>
                setOpts('firma', { places: o.places.slice(0, -1) })
              }
            >
              {pt.sign.remove} ({o.places.length})
            </button>
          )}
        </>
      )}
    </>
  );
}

function Modulo({ s, setOpts, setFields }: PanelProps) {
  const wt = useWt().pdf;
  const pt = usePt();
  const { fields } = s;
  if (!fields) return <p className="small">{pt.working}</p>;
  if (!fields.length) return <p className="small">{wt.noFields}</p>;
  const pretty = (n: string) =>
    n.replace(/[_.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  const set = (i: number, value: string | boolean) =>
    setFields(fields.map((f, k) => (k === i ? ({ ...f, value } as Field) : f)));
  return (
    <>
      {fields.map((f, i) => {
        const key = `${f.doc}.${f.name}`;
        if (f.kind === 'text')
          return (
            <Text
              key={key}
              label={pretty(f.name)}
              value={f.value}
              multiline={f.multiline}
              onChange={(v) => set(i, v)}
            />
          );
        if (f.kind === 'check')
          return (
            <Check
              key={key}
              label={pretty(f.name)}
              value={f.value}
              onChange={(v) => set(i, v)}
            />
          );
        return (
          <Pick
            key={key}
            label={pretty(f.name)}
            value={f.value}
            options={[
              ['', ''],
              ...f.options.map((o): [string, string] => [o, o])
            ]}
            onChange={(v) => set(i, v)}
          />
        );
      })}
      <Check
        label={wt.formLock}
        value={s.opts.modulo.lock}
        onChange={(lock) => setOpts('modulo', { lock })}
      />
    </>
  );
}

function Filigrana({ s, setOpts }: PanelProps) {
  const pt = usePt();
  const o = s.opts.filigrana;
  const set = (v: Partial<Opts['filigrana']>) => setOpts('filigrana', v);
  return (
    <>
      <Seg
        value={o.kind}
        options={[
          ['watermark', pt.wm.watermark],
          ['stamp', pt.wm.stamp]
        ]}
        onChange={(kind) =>
          set(
            kind === 'stamp'
              ? { kind, size: 22, opacity: 90, angle: -8, pos: 'tr' }
              : { kind, size: 60, opacity: 25, angle: 45, pos: 'center' }
          )
        }
      />
      <Text
        label={pt.wm.text}
        value={o.text}
        multiline
        onChange={(text) => set({ text })}
      />
      <Seg
        value={o.text}
        options={[...PRESETS, new Date().toLocaleDateString()].map(
          (x): [string, string] => [x, x]
        )}
        onChange={(text) => set({ text })}
      />
      <Range
        label={pt.wm.size}
        value={o.size}
        min={8}
        max={140}
        onChange={(size) => set({ size })}
      />
      <Range
        label={pt.wm.opacity}
        value={o.opacity}
        min={5}
        max={100}
        unit="%"
        onChange={(opacity) => set({ opacity })}
      />
      <Range
        label={pt.wm.angle}
        value={o.angle}
        min={-90}
        max={90}
        unit="°"
        onChange={(angle) => set({ angle })}
      />
      <div className="two">
        <Pick
          label={pt.wm.position}
          value={o.pos}
          options={(['center', 'tl', 'tr', 'bl', 'br'] as const).map(
            (k): [string, string] => [k, pt.wm[k]]
          )}
          onChange={(v) => set({ pos: v as typeof o.pos })}
        />
        <Color
          label={pt.wm.color}
          value={o.color}
          onChange={(color) => set({ color })}
        />
      </div>
      {o.kind === 'stamp' && (
        <Check
          label={pt.wm.border}
          value={o.border}
          onChange={(border) => set({ border })}
        />
      )}
      <Text
        label={pt.pages}
        hint={pt.pagesDesc}
        value={o.pages}
        onChange={(pages) => set({ pages })}
      />
    </>
  );
}

function Numeri({ s, setOpts }: PanelProps) {
  const pt = usePt();
  const o = s.opts.numeri;
  const set = (v: Partial<Opts['numeri']>) => setOpts('numeri', v);
  return (
    <>
      <Check
        label={pt.num.numbers}
        value={o.numbers}
        onChange={(numbers) => set({ numbers })}
      />
      {o.numbers && (
        <>
          <Seg
            label={pt.num.format}
            value={o.format}
            options={[
              ['{n}', '1'],
              ['{n} / {N}', '1 / 10'],
              [`${pt.page} {n}`, `${pt.page} 1`],
              [`${pt.page} {n} ${pt.of} {N}`, `${pt.page} 1 ${pt.of} 10`],
              ['- {n} -', '- 1 -']
            ]}
            onChange={(format) => set({ format })}
          />
          <Seg
            label={pt.num.position}
            value={o.vpos}
            options={[
              ['bottom', pt.num.bottom],
              ['top', pt.num.top]
            ]}
            onChange={(vpos) => set({ vpos })}
          />
          <Seg
            value={o.align}
            options={[
              ['left', pt.num.left],
              ['center', pt.num.center],
              ['right', pt.num.right]
            ]}
            onChange={(align) => set({ align })}
          />
          <Text
            label={pt.num.startAt}
            type="number"
            min={0}
            value={String(o.start)}
            onChange={(v) => set({ start: Math.max(0, parseInt(v, 10) || 0) })}
          />
          <Check
            label={pt.num.skipFirst}
            value={o.skipFirst}
            onChange={(skipFirst) => set({ skipFirst })}
          />
        </>
      )}
      <Text
        label={pt.num.header}
        value={o.header}
        onChange={(header) => set({ header })}
      />
      <Text
        label={pt.num.footer}
        hint={pt.num.textHint}
        value={o.footer}
        onChange={(footer) => set({ footer })}
      />
      <Range
        label={pt.num.size}
        value={o.size}
        min={6}
        max={28}
        onChange={(size) => set({ size })}
      />
      <Color
        label={pt.num.color}
        value={o.color}
        onChange={(color) => set({ color })}
      />
    </>
  );
}

function Margini({ s, setOpts }: PanelProps) {
  const pt = usePt();
  const o = s.opts.margini;
  return (
    <>
      {(['top', 'bottom', 'left', 'right'] as const).map((k) => (
        <Range
          key={k}
          label={pt.crop[k]}
          value={o[k]}
          min={0}
          max={40}
          unit="%"
          onChange={(v) => setOpts('margini', { [k]: v })}
        />
      ))}
      <Text
        label={pt.pages}
        hint={pt.pagesDesc}
        value={o.pages}
        onChange={(pages) => setOpts('margini', { pages })}
      />
    </>
  );
}

function Oscura({ s, setOpts }: PanelProps) {
  const wt = useWt().pdf;
  const pt = usePt();
  const o = s.opts.oscura;
  return (
    <>
      <p className="small">{pt.redact.warning}</p>
      <div className="row" style={{ alignItems: 'center' }}>
        <b>{fmt(wt.marked, { n: o.rects.length })}</b>
        {o.rects.length > 0 && (
          <button
            type="button"
            className="pl"
            onClick={() => setOpts('oscura', { rects: [] })}
          >
            {wt.clearMarks}
          </button>
        )}
      </div>
      <Range
        label={pt.redact.dpi}
        value={o.dpi}
        min={100}
        max={300}
        step={10}
        onChange={(dpi) => setOpts('oscura', { dpi })}
      />
    </>
  );
}

function Bn({ s, setOpts }: PanelProps) {
  const pt = usePt();
  return (
    <Range
      label={pt.gray.dpi}
      value={s.opts.bn.dpi}
      min={72}
      max={300}
      step={6}
      onChange={(dpi) => setOpts('bn', { dpi })}
    />
  );
}

function Comprimi({ s, setOpts }: PanelProps) {
  const wt = useWt().pdf;
  return (
    <Seg
      label={wt.level}
      value={s.opts.comprimi.level}
      options={(['low', 'medium', 'high'] as const).map((k) => [
        k,
        wt.levels[k]
      ])}
      onChange={(level) => setOpts('comprimi', { level })}
    />
  );
}

function Ocr({ s, setOpts }: PanelProps) {
  const pt = usePt();
  const bt = useBt();
  const names = bt.ocr.languages;
  return (
    <>
      <Pick
        label={pt.ocr.language}
        value={s.opts.ocr.lang}
        options={(['ita', 'eng', 'fra', 'deu', 'spa', 'por'] as const).map(
          (l) => [l, names[l]]
        )}
        onChange={(lang) => setOpts('ocr', { lang })}
      />
      <Text
        label={pt.pages}
        hint={pt.pagesDesc}
        value={s.opts.ocr.pages}
        onChange={(pages) => setOpts('ocr', { pages })}
      />
      <p className="small">{pt.ocr.firstUse}</p>
    </>
  );
}

function Password({ s, setOpts }: PanelProps) {
  const wt = useWt().pdf;
  const pt = usePt();
  const o = s.opts.password;
  return (
    <>
      <Text
        label={pt.password}
        type="password"
        value={o.value}
        onChange={(value) => setOpts('password', { value })}
      />
      <Text
        label={wt.repeat}
        type="password"
        value={o.again}
        hint={o.again && o.again !== o.value ? wt.mismatch : undefined}
        onChange={(again) => setOpts('password', { again })}
      />
    </>
  );
}

function Sblocca({ s }: PanelProps) {
  const wt = useWt().pdf;
  return (
    <p className="small">
      {s.docs.some((d) => d.wasLocked) ? wt.wasLocked : wt.notLocked}
    </p>
  );
}

function Meta({ s }: PanelProps) {
  const wt = useWt().pdf;
  const pt = usePt();
  const [info, setInfo] = useState<[string, string][] | null>(null);
  const bytes = s.docs[0]?.bytes;
  useEffect(() => {
    let alive = true;
    readMetadata(bytes)
      .then((m) =>
        Object.entries(m).filter((r): r is [string, string] => !!r[1])
      )
      .catch(() => [])
      .then((r) => alive && setInfo(r));
    return () => {
      alive = false;
    };
  }, [bytes]);
  if (!info) return null;
  if (!info.length) return <p className="small">{wt.noMeta}</p>;
  return (
    <div style={{ fontSize: 15, overflowWrap: 'anywhere' }}>
      {info.map(([k, v]) => (
        <div key={k}>
          <b>{pt.meta[k as 'title']}:</b> {v}
        </div>
      ))}
    </div>
  );
}

function Appiattisci({ s, setOpts }: PanelProps) {
  const pt = usePt();
  return (
    <Check
      label={pt.flatten.annotations}
      value={s.opts.appiattisci.annots}
      onChange={(annots) => setOpts('appiattisci', { annots })}
    />
  );
}

const PANELS: Partial<
  Record<ToolId, (p: PanelProps) => React.ReactElement | null>
> = {
  firma: Firma,
  modulo: Modulo,
  filigrana: Filigrana,
  numeri: Numeri,
  margini: Margini,
  oscura: Oscura,
  bn: Bn,
  comprimi: Comprimi,
  ocr: Ocr,
  password: Password,
  sblocca: Sblocca,
  meta: Meta,
  appiattisci: Appiattisci
};
