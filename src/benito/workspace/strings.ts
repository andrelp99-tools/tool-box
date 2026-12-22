// BenitoTools: testi della home e delle schermate per tipo di file (italiano + inglese).
import { useTranslation } from 'react-i18next';

const it = {
  home: {
    title: 'Che file hai?',
    search: 'Oppure cerca: firma, sticker, GIF…',
    noResult: 'Niente con questo nome.',
    open: 'Apri o trascina qui un file.',
    yours: 'Preferiti e usati di recente'
  },
  kinds: {
    pdf: ['PDF', 'Firma, unisci, comprimi, converti'],
    foto: ['Foto', 'Ritaglia, togli lo sfondo, comprimi'],
    video: ['Video', 'Taglia, comprimi, fai una GIF'],
    audio: ['Audio', 'Taglia, unisci, converti'],
    documenti: ['Documenti', 'Word, Excel, PowerPoint, eBook'],
    testo: ['Testo e dati', 'Testo, liste, JSON, CSV, XML, numeri, date'],
    qr: ['Codici QR', 'Crea con stile, leggi con la fotocamera']
  } as Record<string, [string, string]>,
  more: 'Altri strumenti',
  allTools: 'Tutti',
  nav: {
    home: 'BenitoTools, vai alla home',
    kinds: 'Tipi di file',
    history: 'Cronologia',
    settings: 'Impostazioni'
  },
  pdf: {
    openTitle: 'Apri un PDF',
    openHint: 'Anche più di uno, o delle foto: diventano pagine.',
    opening: 'Apro il file…',
    badFile:
      'Non riesco ad aprire "{name}": il file è rovinato o non è un PDF.',
    locked: '"{name}" è protetto. Scrivi la password per aprirlo.',
    wrong: 'Password errata.',
    openBtn: 'Apri',
    cancel: 'Annulla',
    close: 'Chiudi file',
    closeConfirm: 'Chiudere il file? Le modifiche non salvate vanno perse.',
    page1: '1 pagina',
    pages: '{n} pagine',
    hint: 'Tocca le pagine per spostarle, ruotarle o eliminarle.',
    addFile: 'Aggiungi file',
    undo: 'Annulla',
    edits: 'Modifiche',
    remove: 'Togli {name}',
    prev: 'Prima',
    next: 'Dopo',
    rotate: 'Ruota',
    dup: 'Duplica',
    blank: 'Pagina bianca',
    extract: 'Estrai',
    del: 'Elimina',
    reverse: 'Inverti ordine',
    all: 'Tutte',
    none: 'Nessuna',
    prevPage: 'Pagina precedente',
    nextPage: 'Pagina successiva',
    apply: 'Applica',
    done: 'Fatto',
    off: 'Togli',
    dismiss: 'Annulla',
    saveAs: 'Salva come',
    save: 'Salva {f}',
    again: 'Scarica di nuovo',
    share: 'Condividi',
    saved: 'Salvato: {name}, {size}',
    error: 'Non riuscito: {msg}',
    ignored: 'In questo formato non valgono: {list}.',
    noText:
      'Nessun testo trovato. Se è una scansione, usa prima "Leggi testo (OCR)".',
    noImages: 'In questo PDF non ci sono immagini da estrarre.',
    imgQuality: 'Risoluzione',
    screen: 'Schermo',
    good: 'Buona',
    print: 'Stampa',
    stage: {
      pages: 'Preparo le pagine…',
      redact: 'Oscuro la pagina {i} di {n}…',
      gray: 'Bianco e nero, pagina {i} di {n}…',
      flatten: 'Appiattisco la pagina {i} di {n}…',
      ocr: 'Leggo la pagina {i} di {n}…',
      compress: 'Comprimo…',
      finish: 'Ultimi ritocchi…',
      convert: 'Converto…',
      download: 'Scarico il motore (solo la prima volta)…'
    },
    formats: {
      docx: 'Word',
      xlsx: 'Excel',
      txt: 'Testo',
      md: 'Markdown',
      epub: 'EPUB',
      webp: 'WebP'
    } as Record<string, string>,
    tools: {
      firma: [
        'Firma',
        'Prepara la firma, poi trascinala sulla pagina. Tocca la pagina per metterne un’altra.'
      ],
      modulo: ['Compila modulo', 'Scrivi nei campi del PDF.'],
      filigrana: ['Filigrana e timbri', 'Una scritta sulle pagine.'],
      numeri: ['Numeri di pagina', 'Anche intestazione e piè di pagina.'],
      margini: ['Ritaglia margini', 'Taglia i bordi delle pagine.'],
      oscura: [
        'Oscura dati',
        'Disegna un riquadro sulla pagina per cancellare davvero quello che c’è sotto. Tocca un riquadro per toglierlo.'
      ],
      bn: [
        'Bianco e nero',
        'Tutto il PDF in scala di grigi. Le pagine diventano immagini.'
      ],
      comprimi: ['Comprimi', 'Riduce il peso del file quando salvi.'],
      ocr: [
        'Leggi testo (OCR)',
        'Rende ricercabile e copiabile una scansione.'
      ],
      estrai: [
        'Estrai immagini',
        'Salva a parte le immagini contenute nelle pagine.'
      ],
      password: ['Metti password', 'La chiede a chi apre il file.'],
      sblocca: ['Togli password', ''],
      meta: ['Togli dati nascosti', 'Autore, date e programma usato.'],
      appiattisci: [
        'Appiattisci',
        'I campi dei moduli diventano parte della pagina.'
      ],
      ripara: [
        'Ripara',
        'Ricostruisce la struttura di un file che dà problemi.'
      ]
    } as Record<string, [string, string]>,
    formLock: 'Blocca i campi: non si potranno più cambiare',
    noFields: 'Questo PDF non ha campi compilabili.',
    marked: 'Riquadri: {n}',
    clearMarks: 'Togli tutti',
    level: 'Quanto',
    levels: { low: 'Leggera', medium: 'Media', high: 'Forte' },
    repeat: 'Ripeti la password',
    mismatch: 'Le due password sono diverse.',
    wasLocked:
      'Questo file era protetto. Quello che salvi sarà senza password.',
    notLocked: 'Questo file non ha password.',
    noMeta: 'Nessun dato nascosto trovato.',
    extractGo: 'Estrai',
    outline:
      'Unendo o spostando le pagine si perdono segnalibri e campi compilabili.'
  }
};

type Dict = typeof it;

const en: Dict = {
  home: {
    title: 'What file do you have?',
    search: 'Or search: sign, sticker, GIF…',
    noResult: 'Nothing with that name.',
    open: 'Open a file or drop it here.',
    yours: 'Favorites and recent'
  },
  kinds: {
    pdf: ['PDF', 'Sign, merge, compress, convert'],
    foto: ['Photos', 'Crop, remove background, compress'],
    video: ['Video', 'Trim, compress, make a GIF'],
    audio: ['Audio', 'Trim, merge, convert'],
    documenti: ['Documents', 'Word, Excel, PowerPoint, eBooks'],
    testo: ['Text and data', 'Text, lists, JSON, CSV, XML, numbers, dates'],
    qr: ['QR codes', 'Create with style, read with the camera']
  },
  more: 'More tools',
  allTools: 'All',
  nav: {
    home: 'BenitoTools, go to home',
    kinds: 'File types',
    history: 'History',
    settings: 'Settings'
  },
  pdf: {
    openTitle: 'Open a PDF',
    openHint: 'More than one is fine, and photos become pages.',
    opening: 'Opening…',
    badFile: 'Cannot open "{name}": the file is damaged or is not a PDF.',
    locked: '"{name}" is protected. Enter the password to open it.',
    wrong: 'Wrong password.',
    openBtn: 'Open',
    cancel: 'Cancel',
    close: 'Close file',
    closeConfirm: 'Close the file? Unsaved changes will be lost.',
    page1: '1 page',
    pages: '{n} pages',
    hint: 'Tap pages to move, rotate or delete them.',
    addFile: 'Add file',
    undo: 'Undo',
    edits: 'Edits',
    remove: 'Remove {name}',
    prev: 'Earlier',
    next: 'Later',
    rotate: 'Rotate',
    dup: 'Duplicate',
    blank: 'Blank page',
    extract: 'Extract',
    del: 'Delete',
    reverse: 'Reverse order',
    all: 'All',
    none: 'None',
    prevPage: 'Previous page',
    nextPage: 'Next page',
    apply: 'Apply',
    done: 'Done',
    off: 'Remove',
    dismiss: 'Cancel',
    saveAs: 'Save as',
    save: 'Save {f}',
    again: 'Download again',
    share: 'Share',
    saved: 'Saved: {name}, {size}',
    error: 'Failed: {msg}',
    ignored: 'Not used in this format: {list}.',
    noText: 'No text found. If it is a scan, use "Read text (OCR)" first.',
    noImages: 'There are no images to extract in this PDF.',
    imgQuality: 'Resolution',
    screen: 'Screen',
    good: 'Good',
    print: 'Print',
    stage: {
      pages: 'Preparing pages…',
      redact: 'Redacting page {i} of {n}…',
      gray: 'Grayscale, page {i} of {n}…',
      flatten: 'Flattening page {i} of {n}…',
      ocr: 'Reading page {i} of {n}…',
      compress: 'Compressing…',
      finish: 'Finishing…',
      convert: 'Converting…',
      download: 'Downloading the engine (first time only)…'
    },
    formats: {
      docx: 'Word',
      xlsx: 'Excel',
      txt: 'Text',
      md: 'Markdown',
      epub: 'EPUB',
      webp: 'WebP'
    },
    tools: {
      firma: [
        'Sign',
        'Prepare the signature, then drag it on the page. Tap the page to add another.'
      ],
      modulo: ['Fill form', 'Type into the PDF fields.'],
      filigrana: ['Watermark and stamps', 'Text over the pages.'],
      numeri: ['Page numbers', 'Header and footer too.'],
      margini: ['Crop margins', 'Cut the page borders.'],
      oscura: [
        'Redact',
        'Draw a box on the page to really delete what is under it. Tap a box to remove it.'
      ],
      bn: [
        'Black and white',
        'The whole PDF in grayscale. Pages become images.'
      ],
      comprimi: ['Compress', 'Makes the file smaller when you save.'],
      ocr: ['Read text (OCR)', 'Makes a scan searchable and copyable.'],
      estrai: ['Extract images', 'Saves the images found in the pages.'],
      password: ['Set password', 'Asked to whoever opens the file.'],
      sblocca: ['Remove password', ''],
      meta: ['Remove hidden data', 'Author, dates and program used.'],
      appiattisci: ['Flatten', 'Form fields become part of the page.'],
      ripara: ['Repair', 'Rebuilds the structure of a problematic file.']
    },
    formLock: 'Lock the fields: they can no longer be changed',
    noFields: 'This PDF has no fillable fields.',
    marked: 'Boxes: {n}',
    clearMarks: 'Remove all',
    level: 'How much',
    levels: { low: 'Light', medium: 'Medium', high: 'Strong' },
    repeat: 'Repeat the password',
    mismatch: 'The two passwords are different.',
    wasLocked:
      'This file was protected. The one you save will have no password.',
    notLocked: 'This file has no password.',
    noMeta: 'No hidden data found.',
    extractGo: 'Extract',
    outline: 'Merging or moving pages loses bookmarks and fillable fields.'
  }
};

export function useWt(): Dict {
  const { i18n } = useTranslation();
  return i18n.language?.startsWith('en') ? en : it;
}

export const fmt = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (m, k) => String(v[k] ?? m));
