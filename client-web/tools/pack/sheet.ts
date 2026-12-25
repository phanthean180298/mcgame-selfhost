/** Lays pictures side by side on as few sheets as possible. */
export interface Spot { readonly page: number; readonly x: number; readonly y: number }
const GAP = 2;

/** Tallest first, in rows. */
export function layOut(sizes: readonly { readonly width: number; readonly height: number }[], most: number): { readonly spots: readonly Spot[]; readonly pages: readonly (readonly [number, number])[] } {
  const order = sizes.map((size, index) => ({ ...size, index })).sort((one, two) => two.height - one.height || two.width - one.width);
  const area = sizes.reduce((sum, { width, height }) => sum + (width + GAP) * (height + GAP), 0);
  const widest = Math.max(1, ...sizes.map(({ width }) => width + GAP));
  const wide = Math.min(most, Math.max(widest, Math.ceil(Math.sqrt(area) * 1.1)));
  const spots = new Array<Spot>(sizes.length);
  const pages: [number, number][] = [];
  let [x, y, row] = [0, 0, 0];
  let page: [number, number] | undefined;
  for (const { width, height, index } of order) {
    if (width > most || height > most) throw new Error(`a picture of ${width} x ${height} does not fit on a sheet`);
    if (x + width > wide) [x, y, row] = [0, y + row, 0];
    if (!page || y + height > most) {
      page = [0, 0];
      pages.push(page);
      [x, y, row] = [0, 0, 0];
    }
    spots[index] = { page: pages.length - 1, x, y };
    page[0] = Math.max(page[0], x + width);
    page[1] = Math.max(page[1], y + height);
    x += width + GAP;
    row = Math.max(row, height + GAP);
  }
  return { spots, pages };
}
