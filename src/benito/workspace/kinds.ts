// BenitoTools: a quale tipo di file appartiene ogni strumento, e quali sono già nella schermata PDF.
import type { DefinedTool } from '../../tools/defineTool';

export const KINDS = [
  'pdf',
  'foto',
  'video',
  'audio',
  'documenti',
  'testo',
  'qr'
] as const;
export type Kind = (typeof KINDS)[number];
/** I tipi principali, nella barra in alto. */
export const MAIN_KINDS: Kind[] = ['pdf', 'foto', 'video', 'audio'];

export const kindLink = (k: Kind) =>
  MAIN_KINDS.includes(k) ? `/${k}` : `/tipo/${k}`;

const BY_PATH: Record<string, Kind[]> = {
  'pdf/office-in-pdf': ['documenti'],
  'pdf/convert-to-pdf': ['foto'],
  'pdf/scansione': ['foto'],
  'image-generic/qr-code': ['qr'],
  'image-generic/leggi-qr': ['qr', 'foto'],
  'gif/images-to-gif': ['foto'],
  'audio/extract-audio': ['audio', 'video'],
  'converters/converti': ['foto', 'video', 'audio', 'documenti'],
  'converters/video-to-gif': ['video']
};

const BY_CATEGORY: Record<DefinedTool['type'], Kind> = {
  pdf: 'pdf',
  'image-generic': 'foto',
  png: 'foto',
  video: 'video',
  gif: 'video',
  audio: 'audio',
  converters: 'documenti',
  string: 'testo',
  list: 'testo',
  json: 'testo',
  csv: 'testo',
  xml: 'testo',
  number: 'testo',
  time: 'testo'
};

export const kindsOfTool = (tool: DefinedTool): Kind[] =>
  BY_PATH[tool.path] ?? [BY_CATEGORY[tool.type]];
export const kindOfCategory = (category: string): Kind | undefined =>
  BY_CATEGORY[category as DefinedTool['type']];

/** Strumenti confluiti nelle schermate uniche: "m" apre una modifica, "f" sceglie il formato. */
const IN_WORKSPACE: Record<string, string> = {
  'pdf/organizza': '/pdf',
  'pdf/merge-pdf': '/pdf',
  'pdf/split-pdf': '/pdf',
  'pdf/firma': '/pdf?m=firma',
  'pdf/compila-modulo': '/pdf?m=modulo',
  'pdf/filigrana': '/pdf?m=filigrana',
  'pdf/numeri-pagina': '/pdf?m=numeri',
  'pdf/ritaglia': '/pdf?m=margini',
  'pdf/oscura': '/pdf?m=oscura',
  'pdf/bianco-nero': '/pdf?m=bn',
  'pdf/compress-pdf': '/pdf?m=comprimi',
  'pdf/ocr': '/pdf?m=ocr',
  'pdf/extract-image-from-pdf': '/pdf?m=estrai',
  'pdf/protect-pdf': '/pdf?m=password',
  'pdf/sblocca': '/pdf?m=sblocca',
  'pdf/rimuovi-metadati': '/pdf?m=meta',
  'pdf/appiattisci': '/pdf?m=appiattisci',
  'pdf/ripara': '/pdf?m=ripara',
  'pdf/pdf-in-word': '/pdf?f=docx',
  'pdf/pdf-in-excel': '/pdf?f=xlsx',
  'pdf/pdf-in-immagini': '/pdf?f=jpg',
  'pdf/pdf-in-testo': '/pdf?f=txt',
  'pdf/pdf-to-epub': '/pdf?f=epub',
  'image-generic/rotate': '/foto?m=ruota',
  'image-generic/crop': '/foto?m=ritaglia',
  'image-generic/resize': '/foto?m=misura',
  'image-generic/watermark': '/foto?m=scritta',
  'image-generic/compress': '/foto?m=comprimi',
  'image-generic/remove-background': '/foto?m=sfondo',
  'video/trim': '/video?m=taglia',
  'video/crop-video': '/video?m=ritaglia',
  'video/rotate': '/video?m=ruota',
  'video/flip': '/video?m=ruota',
  'video/resize': '/video?m=misura',
  'video/comprimi': '/video?m=comprimi',
  'converters/video-to-gif': '/video?f=gif',
  'audio/extract-audio': '/video?f=mp3',
  'audio/trim': '/audio?m=taglia',
  'audio/merge-audio': '/audio',
  'audio/change-speed': '/audio?m=velocita',
  'audio/loop-audio': '/audio?m=ripeti'
};

export const toolLink = (tool: DefinedTool) =>
  IN_WORKSPACE[tool.path] ?? `/${tool.path}`;

const EXT: Record<string, Kind> = {
  pdf: 'pdf',
  ...Object.fromEntries(
    ['heic', 'heif', 'avif', 'tif', 'tiff', 'bmp'].map((x) => [x, 'foto'])
  ),
  ...Object.fromEntries(['mkv', 'mov', 'avi', 'm4v'].map((x) => [x, 'video'])),
  ...Object.fromEntries(['opus', 'm4a', 'flac'].map((x) => [x, 'audio']))
};
function kindOfFile(f: File): Kind | undefined {
  // una GIF può essere animata e un SVG non è fatto di pixel: hanno strumenti loro
  if (/^image\/(gif|svg)/.test(f.type)) return undefined;
  if (f.type === 'application/pdf') return 'pdf';
  const main = { image: 'foto', video: 'video', audio: 'audio' } as const;
  return (
    main[f.type.split('/')[0] as keyof typeof main] ??
    EXT[f.name.split('.').pop()!.toLowerCase()]
  );
}

/** La schermata unica adatta a questi file, se c'è. */
export function workspaceFor(files: File[]): string | undefined {
  const kinds = new Set(files.map(kindOfFile));
  if (kinds.size === 1) {
    const [k] = kinds;
    // la schermata video lavora su un file alla volta
    if (!k || (k === 'video' && files.length > 1)) return undefined;
    return kindLink(k);
  }
  // foto insieme a un PDF diventano pagine
  const mixed = kinds.size === 2 && kinds.has('pdf') && kinds.has('foto');
  return mixed ? '/pdf' : undefined;
}
