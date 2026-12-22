import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';

// BenitoTools: impronta SHA di un file e confronto
export const tool = defineTool('converters', {
  i18n: {
    name: 'converters:benitoFileHash.title',
    description: 'converters:benitoFileHash.description',
    shortDescription: 'converters:benitoFileHash.shortDescription'
  },
  path: 'verifica-file',
  icon: 'material-symbols:verified-outline-rounded',
  keywords: [
    'hash',
    'sha',
    'sha256',
    'checksum',
    'verifica',
    'impronta',
    'integrità'
  ],
  component: lazy(() => import('./index'))
});
