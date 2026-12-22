import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';

// BenitoTools: confronto di due immagini con cursore
export const tool = defineTool('image-generic', {
  i18n: {
    name: 'image:benitoCompare.title',
    description: 'image:benitoCompare.description',
    shortDescription: 'image:benitoCompare.shortDescription'
  },
  path: 'confronta-immagini',
  icon: 'material-symbols:compare-outline-rounded',
  keywords: [
    'confronta',
    'confronto',
    'prima',
    'dopo',
    'compare',
    'before',
    'after'
  ],
  component: lazy(() => import('./index'))
});
