// BenitoTools: colori principali di una foto.
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ToolComponentProps } from '@tools/defineTool';
import { takePendingFiles } from '../../sharedFiles';
import { extractPalette } from './colors';

const TEXT = {
  it: {
    pick: 'Scegli una foto',
    copied: 'Copiato',
    error: 'Non riesco ad aprire questa immagine.'
  },
  en: {
    pick: 'Choose a photo',
    copied: 'Copied',
    error: 'Cannot open this image.'
  }
};

export default function Palette(_props: ToolComponentProps) {
  const { i18n } = useTranslation();
  const t = i18n.language?.startsWith('en') ? TEXT.en : TEXT.it;
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [colors, setColors] = useState<string[]>([]);
  const [copied, setCopied] = useState('');
  const [error, setError] = useState(false);

  const open = async (file: File) => {
    setError(false);
    setColors([]);
    setCopied('');
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 200 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      const ctx = c.getContext('2d')!;
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      setColors(extractPalette(ctx.getImageData(0, 0, c.width, c.height).data));
      setUrl(URL.createObjectURL(file));
    } catch {
      setUrl('');
      setError(true);
    }
  };
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  useEffect(() => {
    const f = takePendingFiles(['image/*'])[0];
    if (f) open(f);
  }, []);

  return (
    <Stack id="tool" spacing={2} mb={4} alignItems="flex-start">
      <Button
        variant="contained"
        size="large"
        onClick={() => input.current?.click()}
      >
        {t.pick}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) open(f);
        }}
      />
      {error && <Alert severity="error">{t.error}</Alert>}
      {url && (
        <Box
          component="img"
          src={url}
          alt=""
          sx={{ maxWidth: '100%', maxHeight: 360, borderRadius: 2 }}
        />
      )}
      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
        {colors.map((hex) => (
          <Button
            key={hex}
            variant="outlined"
            onClick={async () => {
              await navigator.clipboard.writeText(hex);
              setCopied(hex);
            }}
            startIcon={
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: 1,
                  bgcolor: hex,
                  border: '1px solid #8886'
                }}
              />
            }
          >
            {copied === hex ? t.copied : hex}
          </Button>
        ))}
      </Stack>
    </Stack>
  );
}
