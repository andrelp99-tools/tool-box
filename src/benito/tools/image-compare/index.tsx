// BenitoTools: confronta due immagini con un cursore.
import React, { useEffect, useState } from 'react';
import { Box, Button, Slider, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ToolComponentProps } from '@tools/defineTool';
import { takePendingFiles } from '../../sharedFiles';

const TEXT = {
  it: {
    first: 'Prima immagine',
    second: 'Seconda immagine',
    slide: 'Confronto'
  },
  en: { first: 'First image', second: 'Second image', slide: 'Compare' }
};

export default function ImageCompare(_props: ToolComponentProps) {
  const { i18n } = useTranslation();
  const t = i18n.language?.startsWith('en') ? TEXT.en : TEXT.it;
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [pos, setPos] = useState(50);

  useEffect(() => () => URL.revokeObjectURL(a), [a]);
  useEffect(() => () => URL.revokeObjectURL(b), [b]);
  useEffect(() => {
    const [x, y] = takePendingFiles(['image/*']);
    if (x) setA(URL.createObjectURL(x));
    if (y) setB(URL.createObjectURL(y));
  }, []);

  const picker = (label: string, set: (url: string) => void) => (
    <Button component="label" variant="contained" size="large">
      {label}
      <input
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) set(URL.createObjectURL(f));
        }}
      />
    </Button>
  );

  return (
    <Stack id="tool" spacing={2} mb={4}>
      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
        {picker(t.first, setA)}
        {picker(t.second, setB)}
      </Stack>
      {(a || b) && (
        <Box sx={{ position: 'relative', maxWidth: 900, overflow: 'hidden' }}>
          <Box
            component="img"
            src={a || b}
            alt={a ? t.first : t.second}
            sx={{ display: 'block', width: '100%' }}
          />
          {a && b && (
            <>
              <Box
                component="img"
                src={b}
                alt={t.second}
                style={{ clipPath: `inset(0 0 0 ${pos}%)` }}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'fill'
                }}
              />
              <Box
                style={{ left: `${pos}%` }}
                sx={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  width: 2,
                  bgcolor: '#fff',
                  boxShadow: '0 0 0 1px #0008'
                }}
              />
            </>
          )}
        </Box>
      )}
      {a && b && (
        <Slider
          aria-label={t.slide}
          value={pos}
          onChange={(_, v) => setPos(v as number)}
          sx={{ maxWidth: 900 }}
        />
      )}
    </Stack>
  );
}
