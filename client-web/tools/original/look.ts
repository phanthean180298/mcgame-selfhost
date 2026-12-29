/** Pictures and exact places of the windows of the original program. No login and no game server: the program is asked to open its own window on the sign-in screen, so a window holds no data of a player. */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "@playwright/test";
import { ORIGINALS } from "../../folders.ts";
import { alone, choices, choose, elements, headButtons, openWindow, pressHead, type Element } from "./inPage.ts";

/** The untouched skins of the original. Without "icons" the page shows our own earlier frames. */
const PROGRAM = "http://127.0.0.1:5174/?goc&icons=goc";
const PANELS = fileURLToPath(new URL("../../../docs/client/view/view/compDragable/", import.meta.url));
const STAGE = { width: 1100, height: 700 };
const [START_TIME, OPEN_TIME, LIST_TIME, PAGE_TIME] = [45_000, 900, 120, 150];
/** Draws a new frame and gives how often a skin was missing until now. The number stands still once all are there. */
const MISSED = "import('/src/player/flash/pictures.ts').then(({ late, dirty }) => { dirty.stage = true; return late.count; })";
/** Some pictures are not among the original files and stay missing: when nothing is on its way for LOST looks, nothing more comes. */
const [LOOK_AGAIN, CALM, LOST, MOST_LOOKS] = [120, 3, 10, 150];

export interface LookPage { readonly path: readonly string[]; readonly picture: string; readonly elements: readonly Element[] }
export interface Look { readonly panel: string; readonly width: number; readonly height: number; readonly pages: readonly LookPage[] }

const onWay = new WeakMap<Page, { count: number }>();
async function dressed(page: Page): Promise<void> {
  let [before, calm, idle] = [-1, 0, 0];
  for (let looks = 0; looks < MOST_LOOKS && calm < CALM && idle < LOST; looks += 1) {
    const missed = await page.evaluate<number>(MISSED);
    idle = onWay.get(page)!.count > 0 ? 0 : idle + 1;
    calm = missed === before && idle > 0 ? calm + 1 : 0;
    before = missed;
    await page.waitForTimeout(LOOK_AGAIN);
  }
}
async function program(browser: Browser): Promise<Page> {
  const page = await browser.newPage({ viewport: STAGE });
  const files = { count: 0 };
  onWay.set(page, files);
  page.on("request", () => { files.count += 1; });
  page.on("requestfinished", () => { files.count -= 1; });
  page.on("requestfailed", () => { files.count -= 1; });
  await page.goto(PROGRAM, { waitUntil: "domcontentloaded" }).catch(() => { throw new Error("The original program does not answer. Start it with: cd client-demo && pnpm dev"); });
  await page.waitForFunction(() => "game" in window && document.querySelector<HTMLElement>("#wait")?.hidden === true, undefined, { timeout: START_TIME });
  return page;
}

async function pagesOf(page: Page, panel: string, folder: string): Promise<Look> {
  const { width, height, problem } = await page.evaluate(openWindow, [panel, OPEN_TIME] as const);
  if (problem || !(width > 0)) throw new Error(`${panel}: ${problem ?? "the window has no size"}`);
  const zoom = await page.evaluate(() => { const { stage } = (window as unknown as { game: { stage: { stageWidth: number } } }).game; return document.querySelector("canvas")!.getBoundingClientRect().width / stage.stageWidth; });
  const pages: LookPage[] = [];
  const keep = async (path: readonly string[]): Promise<void> => {
    await page.evaluate(alone);
    await dressed(page);
    const picture = `${pages.length + 1}.png`;
    await page.screenshot({ path: join(folder, picture), clip: { x: 0, y: 0, width: Math.min(STAGE.width, width * zoom), height: Math.min(STAGE.height, height * zoom) } });
    pages.push({ path, picture, elements: await page.evaluate(elements) });
  };
  const walk = async (path: readonly string[], done: ReadonlySet<string>): Promise<void> => {
    const all = await page.evaluate(choices);
    const next = all.findIndex(({ name, pages: names }) => !done.has(name) && names.length > 1);
    if (next < 0) return keep(path);
    const { name, pages: names } = all[next]!;
    for (const [index, words] of names.entries()) {
      const here = (await page.evaluate(choices)).findIndex((one) => one.name === name);
      await page.evaluate(choose, [here, index] as const);
      await page.waitForTimeout(PAGE_TIME);
      await walk([...path, words], new Set([...done, name]));
    }
  };
  await walk([], new Set());
  for (const [index, words] of (await page.evaluate(headButtons)).entries()) {
    if (await page.evaluate(pressHead, index)) continue;
    await page.waitForTimeout(PAGE_TIME);
    await keep([words]);
    await page.evaluate(headButtons);
  }
  return { panel, width, height, pages };
}

/** The places as a page to open in a browser: every element in its own box, with the words, size and colour of the original. */
function preview({ panel, width, height, pages }: Look): string {
  const safe = (words: string): string => words.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
  const box = ({ name, kind, x, y, width: w, height: h, text, fontSize, bold, color, align }: Element): string =>
    `<div title="${safe(`${name} (${kind}) ${x},${y} ${w}x${h}`)}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${fontSize ?? 12}px;font-weight:${bold ? 800 : 600};color:${color ?? "#fff"};text-align:${align ?? "left"}">${safe(text ?? "")}</div>`;
  const sheet = (one: LookPage): string => `<h2>${safe(one.path.join(" / ") || panel)}</h2><div class="row"><img src="${one.picture}" width="${width}" alt=""><section style="width:${width}px;height:${height}px">${one.elements.map(box).join("")}</section></div>`;
  return `<!doctype html><meta charset="utf-8"><title>${safe(panel)}</title><style>body{background:#333;color:#fff;font-family:Nunito,sans-serif}.row{display:flex;gap:16px}section{position:relative;background:#174a68}section div{position:absolute;box-sizing:border-box;outline:1px solid #ffffff40;white-space:nowrap;overflow:hidden}</style>${pages.map(sheet).join("")}`;
}

export async function look(panels: readonly string[]): Promise<void> {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await program(browser);
    for (const panel of panels) {
      const folder = join(ORIGINALS, panel);
      mkdirSync(folder, { recursive: true });
      const seen = await pagesOf(page, panel, folder).catch((error: unknown) => { console.info(`${panel}: ${String(error).slice(0, 160)}`); });
      if (!seen) continue;
      writeFileSync(join(folder, "layout.json"), JSON.stringify(seen, undefined, 1));
      writeFileSync(join(folder, "index.html"), preview(seen));
      console.info(`${panel}: ${seen.width} x ${seen.height}, ${seen.pages.length} pages in ${folder}`);
    }
  } finally { await browser.close(); }
}

/** Tries every window once and writes which ones open, with their sizes. */
export async function list(): Promise<void> {
  const names = readdirSync(PANELS).filter((file) => /^[A-Z]\w*\.as$/.test(file) && readFileSync(join(PANELS, file), "utf8").includes("extends DragableCanvas")).map((file) => file.slice(0, -3));
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await program(browser);
    const results: (readonly [string, Awaited<ReturnType<typeof openWindow>>])[] = [];
    for (const name of names) results.push([name, await page.evaluate(openWindow, [name, LIST_TIME] as const)]);
    mkdirSync(ORIGINALS, { recursive: true });
    writeFileSync(join(ORIGINALS, "windows.json"), JSON.stringify(Object.fromEntries(results), undefined, 1));
    const bad = results.filter(([, { problem, width }]) => problem || !(width > 0));
    console.info(`${results.length - bad.length} of ${results.length} windows open. List: ${join(ORIGINALS, "windows.json")}`);
    for (const [name, { problem }] of bad) console.info(`  ${name}: ${problem ?? "no size"}`);
  } finally { await browser.close(); }
}
