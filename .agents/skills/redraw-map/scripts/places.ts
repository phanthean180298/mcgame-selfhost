/**
 * In a few maps the list of trees does not agree with the painted ground: the tree is painted somewhere else.
 * This looks for the painted one in the original ground, so that the cover is cut there and nowhere else.
 */
import type { Page } from "playwright";

interface Wanted { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly cut: readonly number[]; readonly url: string }

/** How far each cover has to move, in steps of the map; `[0, 0]` for all that lie where they should. */
export async function realPlaces(page: Page, ground: string, covers: readonly Wanted[], size: readonly [number, number]): Promise<readonly (readonly [number, number])[]> {
  return page.evaluate(lookForAll, { ground, covers, size });
}

async function lookForAll({ ground, covers, size }: any): Promise<[number, number][]> {
  const { load, canvas } = (window as any).kit;
  const [SHARE, WRONG, ALIKE, FAR, NEAR] = [0.25, 100, 60, 75, 24];
  const [made, pen] = canvas(Math.round(size[0] * SHARE), Math.round(size[1] * SHARE));
  pen.drawImage(await load(ground), 0, 0, made.width, made.height);
  const dots = pen.getImageData(0, 0, made.width, made.height).data;
  const looks: ((dx: number, dy: number) => number)[] = [];
  for (const { x: left, y: top, w, h, cut, url } of covers) {
    const [small, brush] = canvas(Math.ceil(w * SHARE), Math.ceil(h * SHARE));
    brush.drawImage(await load(url), ...cut, 0, 0, w * SHARE, h * SHARE);
    const own = brush.getImageData(0, 0, small.width, small.height).data;
    const solid = Array.from({ length: own.length / 4 }, (_, at) => at).filter((at) => own[at * 4 + 3]! > 200);
    /** Mean difference between the tree and the ground when the tree is moved by so many dots. */
    looks.push((dx, dy) => {
      let [sum, count] = [0, 0];
      for (const at of solid) {
        const [x, y] = [(at % small.width) + Math.round(left * SHARE) + dx, Math.floor(at / small.width) + Math.round(top * SHARE) + dy];
        if (x < 0 || y < 0 || x >= made.width || y >= made.height) continue;
        const to = (y * made.width + x) * 4;
        for (let part = 0; part < 3; part++) sum += Math.abs(dots[to + part]! - own[at * 4 + part]!);
        count++;
      }
      return count > solid.length / 4 ? sum / count : Infinity;
    });
  }
  const around = [-2, -1, 0, 1, 2];
  const isRight = looks.map((look) => Math.min(...around.flatMap((x) => around.map((y) => look(x, y)))) <= WRONG);
  const taken = covers.filter((_: any, index: number) => isRight[index]).map(({ url, x, y }: any) => ({ url, x, y }));
  return covers.map(({ url, x, y }: any, index: number) => {
    if (isRight[index]) return [0, 0];
    let best = [ALIKE, 0, 0];
    for (let dx = -FAR; dx <= FAR; dx++) for (let dy = -FAR; dy <= FAR; dy++) {
      if (taken.some((one: any) => one.url === url && Math.hypot(one.x - x - dx / SHARE, one.y - y - dy / SHARE) < NEAR)) continue;
      const value = looks[index]!(dx, dy);
      if (value < best[0]!) best = [value, dx, dy];
    }
    const [, dx, dy] = best as [number, number, number];
    taken.push({ url, x: x + dx / SHARE, y: y + dy / SHARE });
    return [dx / SHARE, dy / SHARE];
  });
}
