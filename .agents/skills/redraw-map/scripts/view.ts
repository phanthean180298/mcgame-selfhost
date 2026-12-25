/** Shows a map through the real drawing code of the client, without signing in: the newest built source, the pictures in use, NPCs and monsters from the game tables. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { coverSheet } from "../../../../client-web/tools/pack/redrawn.ts";
import { FILES, IN_USE, launch, readJson, rowsOf, type Work } from "./shared.ts";

const TYPES: Readonly<Record<string, string>> = { json: "application/json", webp: "image/webp", avif: "image/avif" };
/** What the client would get after the new pictures are put in, by its name under art/. Nothing in use is changed. */
function draftOf(work: Work): ReadonlyMap<string, { readonly body: Buffer | string; readonly type: string }> {
  const found = new Map<string, { body: Buffer | string; type: string }>();
  const put = (name: string, body: Buffer | string): void => void found.set(name, { body, type: TYPES[name.split(".").pop()!]! });
  const list = readJson<{ maps: number[]; sheets: string[] }>(join(IN_USE, "redrawn.json"));
  const about = readJson<{ things: { id: number; x: number; y: number; sheet?: string; cut?: unknown }[] }>(join(IN_USE, `maps/${work.map}.json`));
  const sheets: string[] = [];
  for (const [screen, small, dots] of [["may-tinh", "", 1.6], ["dien-thoai", ".small", 1]] as const) {
    const folder = work.at("dong-goi", screen, "sheets/creature", ".");
    for (const file of readdirSync(folder)) {
      put(`sheets/creature/${file.replace(/(\.\w+)$/, `${small}$1`)}`, readFileSync(join(folder, file)));
      if (file.endsWith(".json")) sheets.push(`creature/${file.slice(0, -5)}`);
    }
    for (const cover of readJson<any[]>(work.at("ban-do", "che.json"))) {
      const thing = about.things.find(({ id }) => id === Number(cover.k.split("-")[1]))!;
      if (cover.cut) { thing.cut = cover.cut; continue; }
      put(`sheets/item/${cover.k}${small}.json`, JSON.stringify(coverSheet(cover, thing, dots)));
      put(`sheets/item/${cover.k}.0${small}.webp`, readFileSync(work.at("ban-do/nhe", screen, `${cover.k}.webp`)));
      sheets.push(`item/${cover.k}`);
      thing.sheet = `item/${cover.k}`;
    }
    put(`maps/${work.map}${small}.avif`, readFileSync(work.at("ban-do/nhe", screen, `${work.map}.avif`)));
  }
  put(`maps/${work.map}.json`, JSON.stringify(about));
  put("redrawn.json", JSON.stringify({ ...list, maps: [...list.maps, work.map], sheets: [...list.sheets, ...sheets] }));
  return found;
}
const NOBODY = "2060090000119";
export async function viewMap(createServer: any, work: Work, spots: readonly (readonly number[])[], isPhone: boolean, isDraft: boolean): Promise<void> {
  const map = String(work.map);
  const sources = join(FILES, "source");
  /** SOURCE names another copy of the repository, to try drawing code that has not been built yet. */
  const newest = process.env.SOURCE ?? readdirSync(sources).map((name) => join(sources, name)).sort((one, two) => statSync(two).mtimeMs - statSync(one).mtimeMs)[0];
  if (!newest) throw new Error("run make client-build first");
  const npcs = rowsOf("TBL_NPC").filter(({ posMapId }) => posMapId === map).map((row) => ({ id: `npc${row.id}`, name: row.name, look: row.resCode, x: Number(row.posX), y: Number(row.posY), dir: Number(row.posDir) || 0, hue: Number(row.colorCode) || 0, person: row.id }));
  const kinds = new Set(rowsOf("TBL_MAP_CREATURE").filter(({ mid }) => mid === map).map(({ cid }) => cid));
  const monsters = rowsOf("TBL_CREATURE").filter(({ id }) => kinds.has(id)).map((row) => ({ name: row.name, look: row.resCode, hue: Number(row.colorCode) || 0, creature: row.id }));
  const page = { name: "page", configureServer: (server: any) => { server.middlewares.use("/xem", (_: unknown, answer: any) => { answer.setHeader("content-type", "text/html"); answer.end("<!doctype html><style>html,body,#host{margin:0;height:100%;overflow:hidden}</style><div id=host></div>"); }); } };
  const server = await createServer({ root: join(newest, "client-web"), configFile: false, logLevel: "error", cacheDir: join(FILES, "vite-xem"), publicDir: join(FILES, "public"), server: { host: "127.0.0.1", port: 0, fs: { strict: false } }, appType: "custom", plugins: [page] });
  await server.listen();
  const browser = await launch();
  const tab = await browser.newPage(isPhone ? { viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 760 } });
  const [bad, grounds]: [string[], Set<string>] = [[], new Set()];
  let lastAsked = Date.now();
  const asked: string[] = [];
  tab.on("request", (one: any) => { lastAsked = Date.now(); if (process.env.SHOW) asked.push(one.url()); });
  tab.on("requestfinished", () => { lastAsked = Date.now(); });
  tab.on("response", (answer: any) => { const { pathname } = new URL(answer.url()); if (/\/maps\/\d+\.(small\.)?(avif|jpg|webp)$/.test(pathname)) grounds.add(pathname); if (answer.status() > 399 && pathname.startsWith("/art/")) bad.push(pathname); });
  tab.on("pageerror", (error: Error) => bad.push(String(error)));
  if (isDraft) {
    const drafts = draftOf(work);
    await tab.route("**/art/**", (route: any) => {
      const draft = drafts.get(decodeURIComponent(new URL(route.request().url()).pathname).replace(/^.*?\/art\//, ""));
      return draft ? route.fulfill({ body: draft.body, contentType: draft.type }) : route.continue();
    });
  }
  const { port } = server.httpServer!.address() as { port: number };
  await tab.goto(`http://127.0.0.1:${port}/xem${isPhone ? "?pictures=small" : ""}`);
  await tab.evaluate(`(async () => {
    await import("/fonts/nunito.css");
    await Promise.all(["700", "900"].map((weight) => document.fonts.load(weight + " 14px Nunito", "Aăđếơưạ")));
    const { Scene } = await import("/src/world/scene.ts");
    window.errors = []; window.scene = new Scene();
    scene.session = new Proxy({ me: "me", settings: {} }, { get: (own, key) => (key in own ? own[key] : () => Promise.resolve()) });
    scene.onError = (error) => errors.push(String(error));
    await scene.start(document.querySelector("#host"));
  })()`);
  for (const [at, [x = 0, y = 0]] of spots.entries()) {
    const near = monsters.map((one, index) => ({ ...one, id: `c${index}`, x: x - 240 + index * 110, y: y + 60 + (index % 2) * 50, dir: index % 2 ? 4 : 0 }));
    await tab.evaluate(({ map, x, y, near, npcs, me }: any) => { const { scene } = window as any; scene.enter(map, x, y); scene.people([{ id: "me", name: "", look: me, x, y, dir: 0 }, ...near]); scene.npcs(npcs); }, { map: work.map, x, y, near, npcs, me: NOBODY });
    await tab.waitForTimeout(1500);
    /** On a busy computer pictures come late: wait until nothing is asked for any more. */
    for (let calm = 0; calm < 3;) { calm = Date.now() - lastAsked > 1200 ? calm + 1 : 0; await tab.waitForTimeout(500); }
    await tab.screenshot({ path: work.at("xem", `trong-client-${isPhone ? "dien-thoai" : "may-tinh"}-${at + 1}.png`) });
  }
  bad.push(...(await tab.evaluate("errors")));
  if (process.env.SHOW) console.log(asked.filter((one) => one.includes("/art/")).join("\n"));
  console.log("client", newest.split("/").pop(), "| ground", [...grounds].join(" "), "| errors", bad.length ? bad.join("; ") : "none", "| look at", work.at("xem", "."));
  if (bad.length) process.exitCode = 1;
  await browser.close();
  await server.close();
}
