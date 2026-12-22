/// <reference lib="webworker" />
// BenitoTools: Ghostscript servito dall'app stessa (/engines/), in un worker per non bloccare la pagina.

self.onmessage = async (
  e: MessageEvent<{ base: string; args: string[]; input: Uint8Array }>
) => {
  const { base, args, input } = e.data;
  const log: string[] = [];
  try {
    const { default: create } = await import(/* @vite-ignore */ `${base}gs.js`);
    const gs = await create({
      locateFile: (p: string) => `${base}${p}`,
      print: () => {},
      printErr: (t: string) => log.push(t)
    });
    gs.FS.writeFile('/tmp/in.pdf', input);
    const code = gs.callMain([
      '-dBATCH',
      '-dNOPAUSE',
      '-dQUIET',
      ...args,
      '-sOutputFile=/tmp/out.pdf',
      '/tmp/in.pdf'
    ]);
    if (code) throw new Error(`Ghostscript ${code}`);
    const out: Uint8Array = gs.FS.readFile('/tmp/out.pdf');
    self.postMessage({ out }, { transfer: [out.buffer] });
  } catch (err) {
    self.postMessage({
      error: [(err as Error)?.message ?? String(err), ...log.slice(-3)].join(
        '\n'
      )
    });
  }
};
