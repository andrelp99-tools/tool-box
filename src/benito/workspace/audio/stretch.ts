// BenitoTools: cambia la durata di un audio senza cambiarne il tono (WSOLA: pezzi sovrapposti ben allineati).
const N = 2048;
const HOP = N / 2;
const SEEK = 480;

export function stretch(
  data: Float32Array[],
  speed: number
): Float32Array<ArrayBuffer>[] {
  const len = data[0].length;
  const size = Math.max(1, Math.round(len / speed));
  const out = data.map(() => new Float32Array(size));
  const norm = new Float32Array(size);
  const win = Float32Array.from(
    { length: N },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)
  );
  const mono = new Float32Array(len);
  for (const d of data) for (let i = 0; i < len; i++) mono[i] += d[i];

  /** Quanto il pezzo che parte da "a" somiglia al seguito naturale "b". */
  const match = (a: number, b: number) => {
    let s = 0;
    let e = 1e-9;
    for (let i = 0; i < HOP; i += 6) {
      const x = mono[a + i] ?? 0;
      s += x * (mono[b + i] ?? 0);
      e += x * x;
    }
    return s / Math.sqrt(e);
  };
  let prev = 0;
  for (let k = 0; k * HOP < size + HOP; k++) {
    // si parte mezza finestra prima, così anche l'inizio è a volume pieno
    const at = (k - 1) * HOP;
    const ideal = Math.round((at + HOP) * speed) - HOP;
    let from = ideal;
    if (k > 0) {
      const next = prev + HOP;
      let best = -Infinity;
      const tryAt = (a: number) => {
        const m = match(a, next);
        if (m > best) {
          best = m;
          from = a;
        }
      };
      for (let o = -SEEK; o <= SEEK; o += 8) tryAt(ideal + o);
      const mid = from;
      for (let o = -7; o <= 7; o++) tryAt(mid + o);
    }
    for (let i = 0; i < N; i++) {
      const t = at + i;
      const f = from + i;
      if (t < 0 || t >= size || f < 0 || f >= len) continue;
      norm[t] += win[i];
      for (let c = 0; c < data.length; c++) out[c][t] += data[c][f] * win[i];
    }
    prev = from;
  }
  for (const d of out)
    for (let i = 0; i < size; i++) if (norm[i] > 0.05) d[i] /= norm[i];
  return out;
}
