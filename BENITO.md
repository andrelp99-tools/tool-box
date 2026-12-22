# BenitoTools

App personale di strumenti per file, testo e dati, installabile sul telefono (PWA). Link:
https://andrelp99-tools.github.io/tool-box/

Base: fork di [OmniTools](https://github.com/iib0011/omni-tools) (MIT).
Fasi successive porteranno funzioni ispirate a VERT (AGPL-3.0), BentoPDF (AGPL-3.0), Mini QR (GPL-3.0)
e Simon Willison tools (Apache-2.0): da quel momento l'intero progetto è distribuito con licenza AGPL-3.0.

## Modifiche rispetto a OmniTools
- Nome, icona e colori BenitoTools; tolti link esterni (Discord, stelle GitHub, traduzioni Locize).
- Italiano completo (`public/locales/it`), predefinito; solo italiano e inglese.
- Pubblicazione su GitHub Pages in `/tool-box/` (`.github/workflows/deploy.yml`).
- App installabile e offline (service worker `src/sw.ts`, vite-plugin-pwa).
- **Condividi con BenitoTools**: dalla galleria/altre app → pagina `/condividi` con gli strumenti adatti al file.
- **Cronologia** degli ultimi 30 file scaricati o condivisi (max 500 MB, solo sul dispositivo) → `/cronologia`.
- **Impostazioni** → `/impostazioni` (lingua, tema, cronologia, installazione).
- Pulsanti **Condividi** e **Crea sticker** (verso BenitoSticker) sui risultati.
- "Usati di recente" in home (i preferiti c'erano già: stellina sugli strumenti).

Il codice aggiunto è in `src/benito/`; nei file originali solo poche righe marcate "BenitoTools".

## Fasi
1. ✅ Base (questa)
2. ✅ Convertitore universale (`converters/converti`): immagini con ImageMagick WASM, audio e video con mediabunny/WebCodecs, tutto sul dispositivo. Nascosti i convertitori singoli doppioni (JPG, WebP, audio, JPG→PNG).
3. ✅ Leggi QR (fotocamera/immagine), QR con stile e logo (motore di Mini QR), Proteggi foto (volti sfocati + via EXIF/GPS),
   Ritaglia per social, Comprimi video a dimensione obiettivo (WebCodecs, sostituisce quello ffmpeg), OCR in italiano.
   Rilevamento volti: MediaPipe con WASM e modello serviti dall'app (copiati in fase di build).
4. ✅ Strumenti PDF (funzioni ispirate a BentoPDF, riscritte): Organizza, Firma, Compila modulo, Numeri di pagina e
   intestazioni, Filigrana e timbri, Ritaglia margini, PDF in immagini, PDF in testo, Scansione in PDF, OCR PDF
   (ricercabile), Sblocca (qpdf WASM), Rimuovi metadati, Oscura, Appiattisci, Bianco e nero, Ripara.
   Nascosti: editor SimplePDF (servizio esterno), PDF→PNG e Ruota PDF (coperti da PDF in immagini e Organizza).
5. ✅ Documenti (motori pesanti, scaricati solo al primo uso e poi offline):
   - **Convertitore universale** ora accetta anche documenti: Word, Excel, PowerPoint, OpenDocument, RTF, Markdown,
     HTML, EPUB, PDF, eBook (MOBI, FB2, CBZ, XPS), Visio/Publisher. Sceglie da solo il motore (anche due in fila).
   - Scorciatoie nella sezione PDF: **Office in PDF**, **PDF in Word** (anche Markdown/HTML), **PDF in Excel** (tabelle → XLSX/CSV).
   - Motori (`src/benito/docs/`, scaricati in fase di build da `scripts/benito-engines.sh` in `public/engines/`):
     LibreOffice WASM (@matbee/libreoffice-converter, MPL-2.0, ~75 MB), PyMuPDF + pdf2docx in Pyodide
     (@bentopdf/pymupdf-wasm + gs-wasm, AGPL-3.0, ~70 MB), pandoc 3.9 ufficiale (pandoc-wasm, GPL-2.0+, ~16 MB).
   - LibreOffice richiede la pagina "isolata" (SharedArrayBuffer): GitHub Pages non permette intestazioni personalizzate,
     quindi le aggiunge il service worker (`COEP: credentialless`, `COOP: same-origin`). Se la pagina è stata aperta
     prima del service worker, lo strumento la ricarica una volta da solo.

## Una schermata per tipo di file (in corso, ramo `claude/project-thread-87c590`)
Codice in `src/benito/workspace/`. Obiettivo: apri un file e trovi tutte le modifiche per quel tipo, senza sottomenu.
- **Home** (`/`): apri o trascina un file, cerca, tessere per tipo. Più PDF insieme vanno a `/pdf`, gli altri file a `/condividi`.
- **PDF** (`/pdf`): pagine (sposta, ruota, duplica, elimina, unisci, estrai) e 15 modifiche nella stessa schermata, un solo salvataggio.
  Le modifiche si applicano al file originale solo quando si salva, in ordine fisso (`buildPdf` in `pdf/engine.ts`): pagine, oscura, firma,
  rotazione, margini, filigrana, numeri, appiattisci, bianco e nero, OCR, comprimi, dati nascosti, ripara, password.
  Anteprima e PDF finale usano le stesse funzioni di disegno (`pdf/geometry.ts`, con test).
- **Altri tipi** (`/tipo/:kind`): per ora l'elenco degli strumenti di quel tipo. I vecchi indirizzi degli strumenti funzionano ancora;
  le vecchie pagine `/categories/...` portano al tipo giusto.
- Comprimi PDF nella nuova schermata usa il Ghostscript dell'app (`engines/gs-0.1.1`), non quello scaricato da un sito esterno: funziona offline.
- Sicurezza: una pagina eliminata o oscurata viene svuotata prima della copia, perché un link interno poteva riportarla nel file finale.
  "Rimuovi metadati" cancella anche i vecchi oggetti Info/XMP rimasti nel file.
- pdf.worker (`.mjs`) ora è nella cache dell'app: prima i PDF non si aprivano offline.
- Aspetto: caratteri Gabarito e Onest (Fontsource, OFL-1.1, serviti dall'app), icone Tabler (MIT) copiate in `icons.tsx`,
  colori per tipo in `workspace.css`. Vecchie Navbar/Hero/Home non più usate ma ancora nel repo.
- L'OCR scarica ancora motore e lingue da jsDelivr al primo uso, come lo strumento OCR precedente.

## In sospeso
- Schermate foto (`/foto`), video (`/video`) e audio (`/audio`): prima versione, da provare a fondo con file veri.
- Strumenti nuovi da provare: verifica file, palette, confronto immagini.
- I file aperti dalla home passano ancora da `/condividi` se non sono PDF.
- Togliere i file della vecchia home, se Andrea è d'accordo.
- Icona definitiva (la fornisce Andrea).
