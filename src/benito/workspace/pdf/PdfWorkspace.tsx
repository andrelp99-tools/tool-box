// BenitoTools: apri un PDF e trovi tutte le modifiche in un'unica schermata, con un solo salvataggio.
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { Helmet } from 'react-helmet';
import { useSearchParams } from 'react-router-dom';
import { setCurrentTool } from '../../currentTool';
import { docErrorText, EngineNotice } from '../../docs/ui';
import { addToHistory, formatBytes } from '../../history';
import { parseRanges } from '../../pdf/lib';
import { usePt } from '../../pdf/strings';
import { canShareFiles, downloadFile, shareFiles } from '../../share';
import { takePendingFiles } from '../../sharedFiles';
import { useBt } from '../../strings';
import { Range, Seg, Text } from '../controls';
import { Frame } from '../Frame';
import { Ic, IconName } from '../icons';
import { fmt, useWt } from '../strings';
import { useDropFiles } from '../useDropFiles';
import { BigPage } from './BigPage';
import {
  DocSrc,
  ENGINE_FORMATS,
  exportAs,
  extractImages,
  fillDoc,
  Format,
  FORMATS,
  ignoredFor,
  IMAGE_FORMATS,
  imageToPdf,
  makeMeasure,
  NeedPasswordError,
  NoImagesError,
  NoTextError,
  openDoc,
  Progress,
  readFields,
  sameLayout
} from './engine';
import { Measure } from './geometry';
import { PageCtx, PageSvg } from './PageSvg';
import { Panel } from './Panels';
import {
  freshState,
  isDirty,
  isReady,
  movePage,
  newId,
  ON_PAGE,
  ONE_SHOT,
  Opts,
  PageOp,
  pageOp,
  pagesOf,
  State,
  toEdits,
  TOOL_IDS,
  ToolId,
  undoPages
} from './state';

const ICONS: Record<ToolId, IconName> = {
  firma: 'signature',
  modulo: 'forms',
  filigrana: 'rubber-stamp',
  numeri: 'list-numbers',
  margini: 'crop',
  oscura: 'eraser',
  bn: 'contrast-2',
  comprimi: 'file-zip',
  ocr: 'text-scan-2',
  estrai: 'photo-down',
  password: 'lock',
  sblocca: 'lock-open',
  meta: 'eye-off',
  appiattisci: 'stack-2',
  ripara: 'tool'
};
const ACCEPT = ['application/pdf', '.pdf', 'image/*'];

// Il lavoro resta in memoria se si passa a un'altra pagina dell'app e si torna.
let kept: State | null = null;

interface Asking {
  file: File;
  rest: File[];
  /** documenti già aperti prima di questo */
  ready: DocSrc[];
  wrong: boolean;
}

export default function PdfWorkspace() {
  const wt = useWt();
  const w = wt.pdf;
  const pt = usePt();
  const bt = useBt();
  const [params, setParams] = useSearchParams();
  const [s, setS] = useState<State>(() => kept ?? freshState());
  const [measure, setMeasure] = useState<Measure | null>(null);
  const [opening, setOpening] = useState(false);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [stage, setStage] = useState<string | null>(null);
  const [result, setResult] = useState<{ file: File; files: File[] } | null>(
    null
  );
  const [failed, setFailed] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const dragId = useRef<number | null>(null);
  const has = s.docs.length > 0;
  const busy = stage !== null;

  useEffect(() => {
    kept = s;
  }, [s]);
  useEffect(() => setCurrentTool('pdf', 'PDF'), []);
  useEffect(() => {
    makeMeasure().then((m) => setMeasure(() => m));
  }, []);
  const dirty = isDirty(s);
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);

  // ---- apertura ----

  const openFiles = async (
    files: File[],
    ready: DocSrc[] = [],
    password = '',
    replace = false
  ) => {
    setOpening(true);
    setError('');
    setAsking(null);
    const docs = [...ready];
    let list = files;
    while (list.length) {
      const [file, ...rest] = list;
      try {
        docs.push(
          await openDoc(
            file.type.startsWith('image/') ? await imageToPdf(file) : file,
            password
          )
        );
      } catch (e) {
        if (e instanceof NeedPasswordError) {
          setPw('');
          setAsking({ file, rest, ready: docs, wrong: !!password });
          setOpening(false);
          return;
        }
        console.error(e);
        setError(fmt(w.badFile, { name: file.name }));
      }
      password = '';
      list = rest;
    }
    setOpening(false);
    if (!docs.length) return;
    setResult(null);
    setS((prev) => {
      const base = replace
        ? { ...freshState(), sel: prev.sel, format: prev.format }
        : prev;
      const n = base.orig.length;
      const orig = [...base.orig, ...docs];
      const added = pagesOf(orig, n);
      return {
        ...base,
        orig,
        docs: [...base.docs, ...docs],
        pages: [...base.pages, ...added],
        undo: n ? [...base.undo, base.pages] : [],
        fields: null
      };
    });
  };

  // file in arrivo (home, Condividi, cronologia) e strumento scelto dalla ricerca
  useEffect(() => {
    const pending = takePendingFiles(ACCEPT);
    const m = params.get('m') as ToolId;
    const f = params.get('f') as Format;
    if (TOOL_IDS.includes(m) || FORMATS.includes(f)) {
      setS((p) => ({
        ...p,
        sel: TOOL_IDS.includes(m) ? m : p.sel,
        format: FORMATS.includes(f) ? f : p.format
      }));
      setParams({}, { replace: true });
    }
    if (pending.length) openFiles(pending, [], '', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drop = useDropFiles((files) => openFiles(files));
  const pickFiles = () => input.current!.click();

  // ---- modifiche ----

  const setOpts = useCallback(
    <K extends keyof Opts>(id: K, v: Partial<Opts[K]>) => {
      setResult(null);
      setS((p) => ({
        ...p,
        opts: { ...p.opts, [id]: { ...p.opts[id], ...v } }
      }));
    },
    []
  );
  const update = (f: (p: State) => State) => {
    setResult(null);
    setS(f);
  };

  useEffect(() => {
    if (s.sel !== 'modulo' || s.fields || !s.orig.length) return;
    let alive = true;
    readFields(s.orig).then(
      (fields) => alive && setS((p) => ({ ...p, fields }))
    );
    return () => {
      alive = false;
    };
  }, [s.sel, s.fields, s.orig]);

  const pick = (id: ToolId) => {
    setFailed('');
    setS((p) => {
      if (p.sel === id) return { ...p, sel: null };
      const first = p.pages.findIndex((x) => p.picked.includes(x.id));
      const signed = p.pages.findIndex((x) =>
        p.opts.firma.places.some((q) => q.page === x.id)
      );
      const marked = p.pages.findIndex((x) =>
        p.opts.oscura.rects.some((q) => q.page === x.id)
      );
      const big =
        id === 'firma'
          ? signed >= 0
            ? signed
            : first >= 0
              ? first
              : p.pages.length - 1
          : id === 'oscura'
            ? marked >= 0
              ? marked
              : Math.max(0, first)
            : p.big;
      return { ...p, sel: id, big };
    });
  };
  const optRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (s.sel && has)
      optRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [s.sel, has]);

  /** Applica lo strumento aperto (se è pronto) e lo chiude. */
  const commit = async (p: State): Promise<State> => {
    const id = p.sel;
    if (!id || !isReady(p, id)) return p;
    let { docs } = p;
    if (id === 'modulo')
      docs = await Promise.all(
        p.orig.map((d, i) =>
          p.fields!.some((f) => f.doc === i)
            ? fillDoc(
                d,
                p.fields!.filter((f) => f.doc === i),
                p.opts.modulo.lock
              )
            : d
        )
      );
    return {
      ...p,
      docs,
      sel: null,
      on: p.on.includes(id) ? p.on : [...p.on, id]
    };
  };
  const apply = async () => {
    setResult(null);
    setFailed('');
    try {
      setS(await commit(s));
    } catch (e) {
      setFailed(fmt(w.error, { msg: (e as Error).message }));
    }
  };
  const remove = (id: ToolId) =>
    update((p) => {
      const fresh = freshState().opts;
      const opts = { ...p.opts };
      if (id === 'firma') opts.firma = { ...opts.firma, places: [], img: null };
      else if (id in fresh)
        Object.assign(opts, { [id]: fresh[id as keyof Opts] });
      return {
        ...p,
        on: p.on.filter((x) => x !== id),
        sel: p.sel === id ? null : p.sel,
        opts,
        ...(id === 'modulo' ? { docs: p.orig, fields: null } : {})
      };
    });
  const dismiss = (id: ToolId) =>
    ONE_SHOT.includes(id) ? setS((p) => ({ ...p, sel: null })) : remove(id);

  const onSignature = (img: string | null, ratio: number) =>
    update((p) => {
      const page = p.pages[p.big];
      let { places } = p.opts.firma;
      if (!img) places = [];
      else if (!places.length && page)
        places = [
          { id: newId(), page: page.id, rot: page.rot, x: 0.62, y: 0.8, w: 0.3 }
        ];
      return {
        ...p,
        opts: { ...p.opts, firma: { ...p.opts.firma, img, ratio, places } }
      };
    });

  // ---- anteprima ----

  const today = new Date().toLocaleDateString();
  const ctx: PageCtx = useMemo(() => {
    const n = s.pages.length;
    const edits = toEdits(s, s.sel ? [...s.on, s.sel] : s.on);
    return {
      docs: s.docs,
      count: n,
      edits,
      measure,
      today,
      cropIdx: new Set(parseRanges(edits.margini?.pages ?? '', n)),
      wmIdx: new Set(parseRanges(edits.filigrana?.pages ?? '', n))
    };
  }, [s, measure, today]);

  // ---- salvataggio ----

  const progress: Progress = (k, i, n) =>
    setStage(
      `${fmt(w.stage[k], { i: i ?? '', n: n ?? '' })}${
        k === 'convert' && n ? ` ${i}/${n}` : ''
      }`
    );

  const run = async (
    job: (p: State, base: string) => Promise<File[]>,
    zipName: string
  ) => {
    if (busy) return;
    setStage(w.stage.pages);
    setFailed('');
    setResult(null);
    try {
      const p = await commit(s);
      setS(p);
      const base = p.docs[0].name.replace(/\.pdf$/i, '');
      const files = await job(p, base);
      let file = files[0];
      if (files.length > 1) {
        const { default: JSZip } = await import('jszip');
        const z = new JSZip();
        files.forEach((f) => z.file(f.name, f));
        file = new File(
          [await z.generateAsync({ type: 'blob' })],
          `${base}-${zipName}.zip`,
          { type: 'application/zip' }
        );
      }
      downloadFile(file, file.name);
      addToHistory(file);
      setResult({ file, files });
    } catch (e) {
      console.error(e);
      setFailed(
        e instanceof NoTextError
          ? w.noText
          : e instanceof NoImagesError
            ? w.noImages
            : fmt(w.error, { msg: docErrorText(e, bt) })
      );
    } finally {
      setStage(null);
    }
  };

  const save = () =>
    run(
      (p, base) =>
        exportAs(
          { docs: p.docs, pages: p.pages, edits: toEdits(p, p.on) },
          p.format,
          {
            base: p.format === 'pdf' ? `${base}-modificato` : base,
            pageLabel: pt.page,
            dpi: p.dpi,
            quality: p.quality
          },
          progress
        ),
      s.format
    );
  const extractPages = () =>
    run((p, base) => {
      const pages = p.pages.filter((x) => p.picked.includes(x.id));
      return exportAs(
        { docs: p.docs, pages, edits: toEdits(p, p.on) },
        'pdf',
        {
          base: `${base}-estratto`,
          pageLabel: pt.page,
          dpi: p.dpi,
          quality: p.quality
        },
        progress
      );
    }, 'estratto');
  const extractImgs = () =>
    run(
      (p, base) =>
        extractImages(
          { docs: p.docs, pages: p.pages, edits: {} },
          base,
          progress
        ),
      'immagini'
    );

  const share = async () => {
    const list = canShareFiles(result!.files) ? result!.files : [result!.file];
    if (!canShareFiles(list)) downloadFile(result!.file, result!.file.name);
    else await shareFiles(list);
  };

  const close = () => {
    if (dirty && !window.confirm(w.closeConfirm)) return;
    setResult(null);
    setFailed('');
    setS(freshState());
  };

  // ---- interfaccia ----

  const togglePage = (id: number) =>
    setS((p) => ({
      ...p,
      picked: p.picked.includes(id)
        ? p.picked.filter((x) => x !== id)
        : [...p.picked, id]
    }));
  const onPage = has && s.sel && ON_PAGE.includes(s.sel);
  const allPicked = s.picked.length === s.pages.length;
  const label = (f: Format) => w.formats[f] ?? f.toUpperCase();
  const ignored = ignoredFor(s.format).filter(
    (id) => s.on.includes(id as ToolId) || s.sel === id
  );
  const lostOutline =
    s.docs.length === 1 && s.format === 'pdf' && !sameLayout(s.docs, s.pages);
  const op = (id: PageOp, icon: IconName, text: string, disabled = false) => (
    <button
      type="button"
      key={id}
      aria-label={text}
      title={text}
      disabled={disabled}
      onClick={() => update((p) => pageOp(p, id))}
    >
      <Ic n={icon} />
      <span>{text}</span>
    </button>
  );

  return (
    <Frame kind="pdf" className="bench">
      <Helmet title="PDF - BenitoTools" />
      <input
        ref={input}
        hidden
        multiple
        type="file"
        accept={ACCEPT.join(',')}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) openFiles(files);
        }}
      />
      <section className="stage" {...drop.props}>
        {has && (
          <div className="fname">
            <h1>{s.docs[0].name}</h1>
            <span>
              {s.pages.length === 1
                ? w.page1
                : fmt(w.pages, { n: s.pages.length })}
            </span>
            <button
              type="button"
              className="sbtn"
              disabled={!s.undo.length || busy}
              onClick={() => update(undoPages)}
            >
              <Ic n="arrow-back-up" />
              {w.undo}
            </button>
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
          {asking ? (
            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault();
                openFiles([asking.file, ...asking.rest], asking.ready, pw);
              }}
            >
              <p>{fmt(w.locked, { name: asking.file.name })}</p>
              <Text
                label={pt.password}
                type="password"
                value={pw}
                onChange={setPw}
                hint={asking.wrong ? w.wrong : undefined}
              />
              <div className="row">
                <button className="go" disabled={!pw}>
                  {w.openBtn}
                </button>
                <button
                  type="button"
                  className="pl"
                  onClick={() =>
                    asking.ready.length || asking.rest.length
                      ? openFiles(asking.rest, asking.ready)
                      : setAsking(null)
                  }
                >
                  {w.cancel}
                </button>
              </div>
            </form>
          ) : opening ? (
            <p role="status">{w.opening}</p>
          ) : !has ? (
            <button
              type="button"
              className={`openbox ${drop.over ? 'over' : ''}`}
              onClick={pickFiles}
            >
              <Ic n="upload" />
              <h2>{w.openTitle}</h2>
              <span>{w.openHint}</span>
            </button>
          ) : onPage ? (
            <BigPage
              s={s}
              ctx={ctx}
              setOpts={setOpts}
              setBig={(big) => setS((p) => ({ ...p, big }))}
            />
          ) : (
            <>
              <div className="pages">
                {s.pages.map((p, i) => (
                  <button
                    type="button"
                    className="pg"
                    key={p.id}
                    draggable
                    aria-pressed={s.picked.includes(p.id)}
                    aria-label={`${pt.page} ${i + 1}`}
                    onClick={() => togglePage(p.id)}
                    onDragStart={(e) => {
                      dragId.current = p.id;
                      e.dataTransfer.setData('text/plain', String(i + 1));
                    }}
                    onDragOver={(e) =>
                      dragId.current !== null && e.preventDefault()
                    }
                    onDrop={(e) => {
                      if (dragId.current === null) return;
                      e.preventDefault();
                      const id = dragId.current;
                      dragId.current = null;
                      update((q) => movePage(q, id, p.id));
                    }}
                    onDragEnd={() => (dragId.current = null)}
                  >
                    <span className="sh">
                      <PageSvg ctx={ctx} page={p} index={i} aria-hidden />
                    </span>
                    <small>{i + 1}</small>
                  </button>
                ))}
                <button
                  type="button"
                  className="add"
                  onClick={pickFiles}
                  disabled={busy}
                >
                  <Ic n="plus" />
                  {w.addFile}
                </button>
              </div>
              {s.picked.length > 0 && (
                <div className="bar" role="toolbar" aria-label={pt.pages}>
                  <button
                    type="button"
                    onClick={() =>
                      setS((p) => ({
                        ...p,
                        picked: allPicked ? [] : p.pages.map((x) => x.id)
                      }))
                    }
                  >
                    {allPicked ? w.none : w.all}
                  </button>
                  {op('prev', 'arrow-left', w.prev, allPicked)}
                  {op('next', 'arrow-right', w.next, allPicked)}
                  {op('rotate', 'rotate-clockwise', w.rotate)}
                  {op('dup', 'copy', w.dup)}
                  {op('blank', 'file-plus', w.blank)}
                  {allPicked &&
                    s.pages.length > 1 &&
                    op('reverse', 'arrows-exchange', w.reverse)}
                  <button
                    type="button"
                    aria-label={w.extract}
                    title={w.extract}
                    disabled={busy}
                    onClick={extractPages}
                  >
                    <Ic n="file-export" />
                    <span>{w.extract}</span>
                  </button>
                  {op('del', 'trash', w.del, allPicked)}
                </div>
              )}
            </>
          )}
        </div>
        {has && (
          <div className="doneb">
            {s.on.length ? (
              s.on.map((id) => (
                <button
                  type="button"
                  key={id}
                  disabled={busy}
                  aria-label={fmt(w.remove, { name: w.tools[id][0] })}
                  onClick={() => remove(id)}
                >
                  {w.tools[id][0]}
                  <Ic n="x" />
                </button>
              ))
            ) : (
              <p>{w.hint}</p>
            )}
          </div>
        )}
      </section>

      <section className="side">
        <div className="tools">
          <h2>{w.edits}</h2>
          <div className="kgrid">
            {TOOL_IDS.map((id) => {
              const on = s.on.includes(id);
              const open = has && s.sel === id;
              return (
                <React.Fragment key={id}>
                  <button
                    type="button"
                    className={`k ${on ? 'ok' : ''}`}
                    aria-expanded={open}
                    disabled={!has || busy}
                    onClick={() => pick(id)}
                  >
                    <Ic n={ICONS[id]} />
                    {w.tools[id][0]}
                  </button>
                  {open && (
                    <div className="opt" ref={optRef}>
                      <h3>{w.tools[id][0]}</h3>
                      {w.tools[id][1] && <p>{w.tools[id][1]}</p>}
                      <Panel
                        id={id}
                        s={s}
                        setOpts={setOpts}
                        setFields={(fields) =>
                          update((p) => ({ ...p, fields }))
                        }
                        onSignature={onSignature}
                      />
                      <div className="row">
                        {id === 'estrai' ? (
                          <button
                            type="button"
                            className="go"
                            disabled={busy}
                            onClick={extractImgs}
                          >
                            {w.extractGo}
                          </button>
                        ) : (
                          !ONE_SHOT.includes(id) && (
                            <button
                              type="button"
                              className="go"
                              disabled={busy || !isReady(s, id)}
                              onClick={apply}
                            >
                              {on ? w.done : w.apply}
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          className="pl"
                          disabled={busy}
                          onClick={() => dismiss(id)}
                        >
                          {on ? w.off : w.dismiss}
                        </button>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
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
                onClick={() => update((p) => ({ ...p, format: f }))}
              >
                {label(f)}
              </button>
            ))}
          </div>
          {IMAGE_FORMATS.includes(s.format) && (
            <div className="imgq">
              <Seg
                label={w.imgQuality}
                value={s.dpi}
                options={[
                  [72, w.screen],
                  [150, w.good],
                  [300, w.print]
                ]}
                onChange={(dpi) => setS((p) => ({ ...p, dpi }))}
              />
              {s.format !== 'png' && (
                <Range
                  label={pt.img.quality}
                  value={s.quality}
                  min={30}
                  max={100}
                  unit="%"
                  onChange={(quality) => setS((p) => ({ ...p, quality }))}
                />
              )}
            </div>
          )}
          <button
            type="button"
            className="go"
            disabled={!has || busy}
            onClick={save}
          >
            <Ic n="download" />
            {fmt(w.save, { f: label(s.format) })}
          </button>
          {ignored.length > 0 && (
            <p className="msg">
              {fmt(w.ignored, {
                list: ignored.map((id) => w.tools[id][0]).join(', ')
              })}
            </p>
          )}
          {lostOutline && <p className="msg">{w.outline}</p>}
          {ENGINE_FORMATS.includes(s.format) && (
            <EngineNotice engines={['pymupdf']} />
          )}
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
