// BenitoTools: testi della schermata audio.
import { useTranslation } from 'react-i18next';

const it = {
  openTitle: 'Apri un audio',
  openHint: 'Anche più di uno, o un video: ne prendo il suono.',
  bad: 'Non riesco ad aprire "{name}": non contiene audio leggibile.',
  add: 'Aggiungi file',
  up: 'Prima',
  down: 'Dopo',
  listen: 'Ascolta il risultato',
  length: 'Durata finale: {t}',
  working: 'Preparo l’audio…',
  start: 'Inizio',
  end: 'Fine',
  volume: 'Volume',
  normalize: 'Porta il volume al massimo senza distorcere',
  fadeIn: 'Entrata graduale',
  fadeOut: 'Uscita graduale',
  speed: 'Velocità',
  loops: 'Volte',
  tools: {
    taglia: ['Taglia', 'Tiene solo la parte tra inizio e fine.'],
    volume: ['Volume', ''],
    sfuma: ['Dissolvenza', ''],
    velocita: ['Velocità', 'Cambia anche il tono della voce.'],
    ripeti: ['Ripeti', 'Mette l’audio in fila più volte.']
  } as Record<string, [string, string]>
};

const en: typeof it = {
  openTitle: 'Open an audio file',
  openHint: 'More than one is fine, and videos give their sound.',
  bad: 'Cannot open "{name}": it has no readable audio.',
  add: 'Add file',
  up: 'Earlier',
  down: 'Later',
  listen: 'Listen to the result',
  length: 'Final length: {t}',
  working: 'Preparing audio…',
  start: 'Start',
  end: 'End',
  volume: 'Volume',
  normalize: 'Raise the volume to the maximum without distortion',
  fadeIn: 'Fade in',
  fadeOut: 'Fade out',
  speed: 'Speed',
  loops: 'Times',
  tools: {
    taglia: ['Trim', 'Keeps only the part between start and end.'],
    volume: ['Volume', ''],
    sfuma: ['Fade', ''],
    velocita: ['Speed', 'Also changes the pitch.'],
    ripeti: ['Repeat', 'Plays the audio several times in a row.']
  }
};

export function useAt() {
  const { i18n } = useTranslation();
  return i18n.language?.startsWith('en') ? en : it;
}
