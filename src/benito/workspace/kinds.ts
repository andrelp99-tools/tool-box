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

/** Strumenti PDF confluiti nella schermata unica: "m" apre una modifica, "f" sceglie il formato. */
const IN_WORKSPACE: Record<string, string> = {
  'pdf/organizza': '',
  'pdf/merge-pdf': '',
  'pdf/split-pdf': '',
  'pdf/firma': 'm=firma',
  'pdf/compila-modulo': 'm=modulo',
  'pdf/filigrana': 'm=filigrana',
  'pdf/numeri-pagina': 'm=numeri',
  'pdf/ritaglia': 'm=margini',
  'pdf/oscura': 'm=oscura',
  'pdf/bianco-nero': 'm=bn',
  'pdf/compress-pdf': 'm=comprimi',
  'pdf/ocr': 'm=ocr',
  'pdf/extract-image-from-pdf': 'm=estrai',
  'pdf/protect-pdf': 'm=password',
  'pdf/sblocca': 'm=sblocca',
  'pdf/rimuovi-metadati': 'm=meta',
  'pdf/appiattisci': 'm=appiattisci',
  'pdf/ripara': 'm=ripara',
  'pdf/pdf-in-word': 'f=docx',
  'pdf/pdf-in-excel': 'f=xlsx',
  'pdf/pdf-in-immagini': 'f=jpg',
  'pdf/pdf-in-testo': 'f=txt',
  'pdf/pdf-to-epub': 'f=epub'
};

export function toolLink(tool: DefinedTool) {
  const q = IN_WORKSPACE[tool.path];
  if (q === undefined) return `/${tool.path}`;
  return q ? `/pdf?${q}` : '/pdf';
}
