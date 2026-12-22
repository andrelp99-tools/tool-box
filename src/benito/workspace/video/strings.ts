// BenitoTools: testi della schermata video.
import { useTranslation } from 'react-i18next';

const it = {
  open: 'Apri un video',
  openHint: 'Resta sul tuo dispositivo.',
  bad: 'Non riesco ad aprire "{name}" come video.',
  hint: 'Scegli le modifiche: si applicano tutte quando salvi.',
  noPreview: 'Il browser non mostra l’anteprima, ma puoi provare a salvare.',
  closeConfirm: 'Chiudere il video? Le modifiche non salvate vanno perse.',
  tools: {
    taglia: 'Taglia',
    ritaglia: 'Ritaglia',
    ruota: 'Ruota e specchia',
    misura: 'Ridimensiona',
    comprimi: 'Comprimi',
    muto: 'Togli audio'
  },
  start: 'Inizio',
  end: 'Fine',
  length: 'Durata: {t}',
  box: 'Riquadro di ritaglio',
  boxHint: 'Trascina il riquadro o i suoi angoli sul video.',
  ratio: 'Proporzioni',
  free: 'Libere',
  turn: 'Ruota di 90°',
  flip: 'Specchia in orizzontale',
  side: 'Lato lungo massimo',
  same: 'Originale',
  mb: 'Peso massimo',
  noMb: 'Nessuno',
  mbHint: 'Se serve riduco anche le misure del video.',
  quality: 'Qualità',
  low: 'Bassa',
  medium: 'Media',
  high: 'Alta',
  muteCheck: 'Salva senza audio',
  audioOnly: 'Solo audio (MP3)',
  noAudio: 'Questo video non ha audio.',
  gifLong:
    'Una GIF può durare al massimo {n} secondi: accorcia il video con "Taglia".',
  tooBig:
    'Non riesco a stare sotto {n} MB: accorcia il video o riduci le misure.',
  play: 'Riproduci',
  pause: 'Pausa',
  position: 'Posizione nel video',
  working: 'Preparo il video… {p}%',
  stop: 'Ferma',
  links: {
    'video/merge-video': 'Unisci video',
    'video/change-speed': 'Cambia velocità',
    'video/add-audio': 'Aggiungi audio',
    'video/loop': 'Ripeti'
  } as Record<string, string>
};
const en: typeof it = {
  open: 'Open a video',
  openHint: 'It stays on your device.',
  bad: 'Cannot open "{name}" as a video.',
  hint: 'Choose the edits: they all apply when you save.',
  noPreview: 'The browser cannot preview it, but you can try saving.',
  closeConfirm: 'Close the video? Unsaved changes will be lost.',
  tools: {
    taglia: 'Trim',
    ritaglia: 'Crop',
    ruota: 'Rotate and mirror',
    misura: 'Resize',
    comprimi: 'Compress',
    muto: 'Remove audio'
  },
  start: 'Start',
  end: 'End',
  length: 'Length: {t}',
  box: 'Crop box',
  boxHint: 'Drag the box or its corners on the video.',
  ratio: 'Aspect ratio',
  free: 'Free',
  turn: 'Rotate 90°',
  flip: 'Mirror horizontally',
  side: 'Longest side',
  same: 'Original',
  mb: 'Maximum weight',
  noMb: 'None',
  mbHint: 'If needed, the video size goes down too.',
  quality: 'Quality',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  muteCheck: 'Save without audio',
  audioOnly: 'Audio only (MP3)',
  noAudio: 'This video has no audio.',
  gifLong: 'A GIF can last {n} seconds at most: shorten the video with "Trim".',
  tooBig: 'Cannot stay under {n} MB: shorten or resize the video.',
  play: 'Play',
  pause: 'Pause',
  position: 'Position in the video',
  working: 'Preparing the video… {p}%',
  stop: 'Stop',
  links: {
    'video/merge-video': 'Merge videos',
    'video/change-speed': 'Change speed',
    'video/add-audio': 'Add audio',
    'video/loop': 'Loop'
  }
};
export const useVt = () =>
  useTranslation().i18n.language?.startsWith('en') ? en : it;
