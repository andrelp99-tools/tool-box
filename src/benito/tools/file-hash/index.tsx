// BenitoTools: impronta SHA di un file, con confronto.
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Stack, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ToolComponentProps } from '@tools/defineTool';
import { takePendingFiles } from '../../sharedFiles';

const ALGOS = ['SHA-256', 'SHA-1', 'SHA-512'] as const;
const TEXT = {
  it: {
    pick: 'Scegli un file',
    working: 'Calcolo…',
    paste: 'Incolla l’impronta da confrontare',
    same: 'Il file corrisponde',
    diff: 'Il file NON corrisponde',
    copy: 'Copia',
    error: 'Non riesco a leggere il file (forse è troppo grande).'
  },
  en: {
    pick: 'Choose a file',
    working: 'Working…',
    paste: 'Paste the hash to compare',
    same: 'The file matches',
    diff: 'The file does NOT match',
    copy: 'Copy',
    error: 'Cannot read the file (it may be too large).'
  }
};

export default function FileHash(_props: ToolComponentProps) {
  const { i18n } = useTranslation();
  const t = i18n.language?.startsWith('en') ? TEXT.en : TEXT.it;
  const input = useRef<HTMLInputElement>(null);
  const job = useRef(0);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [hashes, setHashes] = useState<string[]>([]);
  const [expected, setExpected] = useState('');

  const run = async (file: File) => {
    const id = ++job.current;
    setName(file.name);
    setHashes([]);
    setError(false);
    setBusy(true);
    try {
      const data = await file.arrayBuffer();
      const out: string[] = [];
      for (const a of ALGOS) {
        const d = new Uint8Array(await crypto.subtle.digest(a, data));
        out.push([...d].map((b) => b.toString(16).padStart(2, '0')).join(''));
      }
      if (id === job.current) setHashes(out);
    } catch {
      if (id === job.current) setError(true);
    } finally {
      if (id === job.current) setBusy(false);
    }
  };

  useEffect(() => {
    const f = takePendingFiles(['*/*'])[0];
    if (f) run(f);
  }, []);

  const want = expected.replace(/\s/g, '').toLowerCase();
  return (
    <Stack id="tool" spacing={2} mb={4}>
      <Box>
        <Button
          variant="contained"
          size="large"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? t.working : t.pick}
        </Button>
        <input
          ref={input}
          type="file"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) run(f);
          }}
        />
      </Box>
      {name && <Box sx={{ overflowWrap: 'anywhere' }}>{name}</Box>}
      {error && <Alert severity="error">{t.error}</Alert>}
      <TextField
        label={t.paste}
        value={expected}
        onChange={(e) => setExpected(e.target.value)}
        fullWidth
      />
      {want && hashes.length > 0 && (
        <Alert severity={hashes.includes(want) ? 'success' : 'error'}>
          {hashes.includes(want) ? t.same : t.diff}
        </Alert>
      )}
      {hashes.map((h, i) => (
        <Stack key={h} direction="row" spacing={1} alignItems="center">
          <TextField
            label={ALGOS[i]}
            value={h}
            fullWidth
            InputProps={{ readOnly: true }}
          />
          <Button onClick={() => navigator.clipboard.writeText(h)}>
            {t.copy}
          </Button>
        </Stack>
      ))}
    </Stack>
  );
}
