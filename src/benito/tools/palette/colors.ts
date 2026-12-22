/** Colori più presenti (RGBA in ingresso), scartando quelli quasi uguali. */
export function extractPalette(data: Uint8ClampedArray, max = 8): string[] {
  const bins = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bin[0] += r;
    bin[1] += g;
    bin[2] += b;
    bin[3]++;
    bins.set(key, bin);
  }
  const out: number[][] = [];
  // sotto l'1% sono quasi sempre sfumature lungo i bordi
  const min = data.length / 4 / 100;
  for (const [r, g, b, n] of [...bins.values()].sort((x, y) => y[3] - x[3])) {
    if (out.length && n < min) break;
    const c = [r / n, g / n, b / n];
    if (out.every((o) => Math.hypot(...o.map((v, i) => v - c[i])) > 48))
      out.push(c);
    if (out.length === max) break;
  }
  return out.map(
    (c) =>
      '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
  );
}
