import { ENGINE_URL } from '../../docs/engines';

const QUALITY = { low: '/printer', medium: '/ebook', high: '/screen' };

/** Riduce il peso del PDF. Se il motore non si scarica o fallisce lancia un errore. */
export function gsCompress(
  bytes: Uint8Array,
  level: keyof typeof QUALITY
): Promise<Uint8Array> {
  const worker = new Worker(new URL('./gs.worker.ts', import.meta.url), {
    type: 'module'
  });
  return new Promise<Uint8Array>((resolve, reject) => {
    worker.onmessage = ({ data }) =>
      data.out ? resolve(data.out) : reject(new Error(data.error));
    worker.onerror = (e) => reject(new Error(e.message || 'Ghostscript'));
    worker.postMessage({
      base: new URL(`${ENGINE_URL.ghostscript}assets/`, location.href).href,
      input: bytes,
      args: [
        '-sDEVICE=pdfwrite',
        '-dCompatibilityLevel=1.5',
        `-dPDFSETTINGS=${QUALITY[level]}`,
        // senza questa opzione /screen e /ebook girano le pagine in base al testo
        '-dAutoRotatePages=/None'
      ]
    });
  }).finally(() => worker.terminate());
}
