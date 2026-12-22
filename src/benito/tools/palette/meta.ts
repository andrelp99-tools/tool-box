import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';

// BenitoTools: colori principali di una foto
export const tool = defineTool('image-generic', {
  i18n: {
    name: 'image:benitoPalette.title',
    description: 'image:benitoPalette.description',
    shortDescription: 'image:benitoPalette.shortDescription'
  },
  path: 'palette',
  icon: 'material-symbols:palette-outline',
  keywords: ['palette', 'colori', 'hex', 'rgb', 'colors', 'contagocce'],
  component: lazy(() => import('./index'))
});
