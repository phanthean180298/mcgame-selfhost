/** Which figures a map needs, which of them are drawn already or share a drawing, and the pose sheets to draw from. */
import { existsSync, writeFileSync } from "node:fs";
import { FINE, IN_USE, movieFile, movieOf, nameOf, openBrowser, readJson, rowsOf, writeJson, writePicture, type Work } from "./shared.ts";

export interface Sheet { readonly name: string; readonly code: string; readonly ids: readonly number[]; readonly running: readonly number[]; readonly cols: number; readonly rows: number; readonly back: boolean; readonly cells: readonly string[] }
export interface Boxes { readonly box: readonly (readonly number[])[]; readonly size: readonly (readonly [number, number])[] }
export interface Figure { readonly code: string; readonly file: string; readonly names: readonly string[]; readonly colours: readonly string[]; readonly state: "drawn" | "twin" | "new" | "invisible" | "missing"; readonly twinOf?: string }

/** Two outlines are the same drawing from here on. Between the two numbers a person has to look. */
const SAME = 0.95;
const NEAR = 0.88;
const PAPER = [1536, 1024] as const;
const FRONT = "0-";
const BACK = "4-";
const ACTIONS = ["standing", "running", "dashing", "striking", "fallen on the ground", "flinching from a hit", "guarding", "casting"];
const drawnFiles = (): ReadonlySet<string> => {
  const list = `${IN_USE}/redrawn.json`;
  return new Set(existsSync(list) ? readJson<{ sheets: string[] }>(list).sheets : []);
};
/** Gates and other effects are not figures. */
const isFigure = (code: string): boolean => /^2060\d/.test(code) || /^2050\d/.test(code);

export async function listFigures(work: Work): Promise<void> {
  const map = String(work.map);
  const creatures = new Map(rowsOf("TBL_CREATURE").map((row) => [row.id, row] as const));
  const used = [
    ...rowsOf("TBL_NPC").filter(({ posMapId }) => posMapId === map),
    ...rowsOf("TBL_MAP_CREATURE").filter(({ mid }) => mid === map).flatMap(({ cid }) => { const creature = creatures.get(cid); return creature ? [creature] : []; }),
  ].filter(({ resCode }) => isFigure(resCode ?? ""));
  const drawn = drawnFiles();
  const codes = [...new Set(used.map(({ resCode }) => resCode!))];
  /** Every figure file of the game that is drawn already may lend its drawing. */
  const everyCode = [...new Set(["TBL_CREATURE", "TBL_NPC"].flatMap((table) => rowsOf(table).map(({ resCode }) => resCode ?? "")))].filter((code) => isFigure(code) && movieFile(code) && drawn.has(nameOf(code)));
  const { page, browser } = await openBrowser();
  const lookOf = async (code: string): Promise<any> => {
    const { frames, pictures, parts } = movieOf(code);
    const [id] = frames[(parts["0-0"] ?? [0])[0]]?.[0] ?? [];
    const first = pictures.find((picture) => picture.id === id) ?? pictures[0];
    return first && page.evaluate(async (url: string) => {
      const { load, boxOf, canvas } = (window as any).kit;
      const image = await load(url);
      const box = boxOf(image, 2, 90);
      if (!box) return undefined;
      const [, pen] = canvas(48, 48);
      pen.drawImage(image, box[0], box[1], box[2] - box[0], box[3] - box[1], 0, 0, 48, 48);
      const { data } = pen.getImageData(0, 0, 48, 48);
      return { mask: Array.from({ length: 48 * 48 }, (_, at) => (data[at * 4 + 3] > 127 ? 1 : 0)), wide: box[2] - box[0], high: box[3] - box[1] };
    }, first.url);
  };
  const known = new Map<string, any>();
  for (const code of everyCode) known.set(code, await lookOf(code));
  const figures: Figure[] = [];
  for (const code of codes) {
    const mine = used.filter(({ resCode }) => resCode === code);
    const about = { code, file: movieFile(code) ? nameOf(code) : "", names: [...new Set(mine.map(({ name }) => name!))], colours: [...new Set(mine.map(({ colorCode, brightCode }) => `${Number(colorCode) || 0}/${Number(brightCode) || 0}`))] };
    if (!about.file) { figures.push({ ...about, state: "missing" }); continue; }
    if (drawn.has(about.file)) { figures.push({ ...about, state: "drawn" }); continue; }
    const look = await lookOf(code);
    if (!look) { figures.push({ ...about, state: "invisible" }); continue; }
    const alike = [...known].flatMap(([other, its]) => {
      if (!its || Math.abs(Math.log(look.wide / look.high / (its.wide / its.high))) > 0.12) return [];
      let [both, any] = [0, 0];
      look.mask.forEach((dot: number, at: number) => { both += dot & its.mask[at]; any += dot | its.mask[at]; });
      return both / any >= NEAR ? [{ other, share: both / any }] : [];
    }).sort((one, two) => two.share - one.share)[0];
    if (alike) console.log(`${code} looks like ${alike.other} (${alike.share.toFixed(2)}${alike.share < SAME ? ", look yourself" : ""})`);
    figures.push(alike && alike.share >= SAME ? { ...about, state: "twin", twinOf: alike.other } : { ...about, state: "new" });
  }
  await browser.close();
  writeJson(work.at("quai-npc.json"), figures);
  for (const { state, code, file, names, colours, twinOf } of figures) console.log([state.padEnd(9), code, file || "-", colours.join(" "), names.join(", "), twinOf ? `= ${twinOf}` : ""].join(" | "));
}

/** Pictures used from the front, then those only used from behind. Each group is one sheet. */
function sheetsOf(code: string, wanted: boolean): readonly Sheet[] {
  if (!wanted) return [];
  const { frames, pictures, parts } = movieOf(code);
  const seen = (side: string): Map<number, string> => {
    const found = new Map<number, string>();
    for (const [part, [from, length]] of Object.entries(parts)) if (part.startsWith(side)) for (let at = from; at < from + length; at++) for (const [id] of frames[at] ?? []) if (!found.has(id)) found.set(id, ACTIONS[Number(part.slice(2))] ?? "acting");
    return found;
  };
  const [front, back] = [seen(FRONT), seen(BACK)];
  const groups = [
    { name: "truoc", back: false, ids: pictures.map(({ id }) => id).filter((id) => front.has(id) || !back.has(id)) },
    { name: "sau", back: true, ids: pictures.map(({ id }) => id).filter((id) => back.has(id) && !front.has(id)) },
  ].filter(({ ids }) => ids.length);
  return groups.map(({ name, back: isBack, ids }) => {
    const cells = ids.map((id) => (isBack ? back : front).get(id) ?? "extra");
    const cols = ids.length <= 3 ? ids.length : Math.ceil(ids.length / 2);
    return { name: `${code}-${name}`, code, ids, running: cells.flatMap((cell, at) => (cell === ACTIONS[1] ? [at] : [])), cols, rows: Math.ceil(ids.length / cols), back: isBack, cells };
  });
}

/** Draws the pose sheets in the grid that shows the figures largest (a sheet that is drawn already keeps its grid), writes a first draft of every prompt, and never touches a prompt that exists. `self` also makes stand-ins to try the later steps without drawing anything. */
export async function makePoses(work: Work, template: string, codes: readonly string[], self: boolean): Promise<void> {
  const figures = readJson<readonly Figure[]>(work.at("quai-npc.json"));
  const sheets = figures.flatMap(({ code, state }) => sheetsOf(code, state === "new" && (!codes.length || codes.includes(code))));
  const { page, browser } = await openBrowser();
  const boxes: Record<string, Boxes> = {};
  const list = work.at("bang.json");
  const earlier = new Map((existsSync(list) ? readJson<readonly Sheet[]>(list) : []).map((sheet) => [sheet.name, sheet] as const));
  const laid: Sheet[] = [];
  for (const planned of sheets) {
    const before = existsSync(work.at("ra", `${planned.name}.png`)) ? earlier.get(planned.name) : undefined;
    const sheet = before ?? planned;
    const all = movieOf(sheet.code).pictures;
    const urls = sheet.ids.map((id) => all.find((picture) => picture.id === id)!.url);
    const made = await page.evaluate(async ({ urls, fixed, paper, fine }: any) => {
      const { load, boxOf, canvas, data } = (window as any).kit;
      const images = await Promise.all(urls.map(load));
      const box = images.map((image: any) => boxOf(image, fine, 60) ?? [0, 0, image.width, image.height]);
      const zoomOf = (cols: number, rows: number): number => Math.min(...box.map((one: number[]) => Math.min((paper[0] / cols * 0.88) / (one[2]! - one[0]!), (paper[1] / rows * 0.84) / (one[3]! - one[1]!))));
      const grids = urls.map((_: string, at: number) => [at + 1, Math.ceil(urls.length / (at + 1))]);
      const [cols, rows] = fixed ?? grids.reduce((best: number[], grid: number[]) => (zoomOf(grid[0]!, grid[1]!) > zoomOf(best[0]!, best[1]!) * 1.02 ? grid : best));
      const [wide, high, zoom] = [paper[0] / cols, paper[1] / rows, zoomOf(cols, rows)];
      const draw = (ground?: string): string => {
        const [made, pen] = canvas(...paper);
        if (ground) { pen.fillStyle = ground; pen.fillRect(0, 0, ...paper); }
        images.forEach((image: any, at: number) => {
          const [left, top, right, bottom] = box[at];
          pen.drawImage(image, ((at % cols) + 0.5) * wide - ((left + right) / 2) * zoom, (Math.floor(at / cols) + 0.5) * high - ((top + bottom) / 2) * zoom, image.width * zoom, image.height * zoom);
        });
        return data(made);
      };
      return { cols, rows, box, size: images.map((image: any) => [image.width, image.height]), sheet: draw("#c8c8c8"), bare: draw() };
    }, { urls, fixed: before && [before.cols, before.rows], paper: PAPER, fine: FINE });
    const layout: Sheet = { ...sheet, cols: made.cols, rows: made.rows };
    laid.push(layout);
    boxes[sheet.name] = { box: made.box, size: made.size };
    writePicture(work.at("mau", `${sheet.name}.png`), made.sheet);
    if (self) writePicture(work.at("ra", `${sheet.name}.png`), made.bare);
    const prompt = work.at("loi", `${sheet.name}.txt`);
    const { names } = figures.find(({ code }) => code === sheet.code)!;
    if (!existsSync(prompt)) writeFileSync(prompt, draftOf(template, layout, names));
    console.log(sheet.name, `${layout.ids.length} pictures, ${layout.cols} x ${layout.rows}`, names.join(", "));
  }
  await browser.close();
  const others = codes.length ? [...earlier.values()].filter(({ name }) => !boxes[name]) : [];
  writeJson(list, [...others, ...laid]);
  const places = work.at("khung.json");
  writeJson(places, others.length && existsSync(places) ? { ...readJson<Record<string, Boxes>>(places), ...boxes } : boxes);
}
function draftOf(template: string, sheet: Sheet, names: readonly string[]): string {
  const cells = sheet.cells.map((cell, at) => `${at + 1} ${cell}`).join("; ");
  const view = sheet.back
    ? "These are views from BEHIND: the figure walks away to the UPPER LEFT, the toes point LEFT, the back of the head is turned to the viewer. A face is seen only where picture 1 shows one."
    : "The figure looks to the LOWER RIGHT, as in picture 1.";
  return template.replaceAll("{GRID}", `${sheet.cols} columns by ${sheet.rows} rows, ${sheet.ids.length} figures`).replaceAll("{VIEW}", view).replaceAll("{CELLS}", cells).replaceAll("{NAMES}", names.join(", "));
}
