/** Shows a map through the real drawing code of the client, without signing in: the newest built source, the pictures in use, NPCs and monsters from the game tables. */
import { readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { FILES, ROOT, rowsOf, type Work } from "./shared.ts";

const NOBODY = "2060090000119";
export async function viewMap(createServer: any, work: Work, spots: readonly (readonly number[])[], isPhone: boolean): Promise<void> {
  const map = String(work.map);
  const sources = join(FILES, "source");
  const newest = readdirSync(sources).map((name) => join(sources, name)).sort((one, two) => statSync(two).mtimeMs - statSync(one).mtimeMs)[0];
  if (!newest) throw new Error("run make client-build first");
  const npcs = rowsOf("TBL_NPC").filter(({ posMapId }) => posMapId === map).map((row) => ({ id: `npc${row.id}`, name: row.name, look: row.resCode, x: Number(row.posX), y: Number(row.posY), dir: Number(row.posDir) || 0, hue: Number(row.colorCode) || 0, person: row.id }));
  const kinds = new Set(rowsOf("TBL_MAP_CREATURE").filter(({ mid }) => mid === map).map(({ cid }) => cid));
  const monsters = rowsOf("TBL_CREATURE").filter(({ id }) => kinds.has(id)).map((row) => ({ name: row.name, look: row.resCode, hue: Number(row.colorCode) || 0, creature: row.id }));
  const page = { name: "page", configureServer: (server: any) => { server.middlewares.use("/xem", (_: unknown, answer: any) => { answer.setHeader("content-type", "text/html"); answer.end("<!doctype html><style>html,body,#host{margin:0;height:100%;overflow:hidden}</style><div id=host></div>"); }); } };
  const server = await createServer({ root: join(newest, "client-web"), configFile: false, logLevel: "error", cacheDir: join(FILES, "vite-xem"), publicDir: join(FILES, "public"), server: { host: "127.0.0.1", port: 0, fs: { strict: false } }, appType: "custom", plugins: [page] });
  await server.listen();
  const { chromium } = createRequire(join(ROOT, "client-demo/"))("@playwright/test");
  const browser = await chromium.launch({ channel: "chrome" });
  const tab = await browser.newPage(isPhone ? { viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 760 } });
  const [bad, grounds]: [string[], Set<string>] = [[], new Set()];
  tab.on("response", (answer: any) => { const { pathname } = new URL(answer.url()); if (/\/maps\/\d+\.(small\.)?(avif|jpg|webp)$/.test(pathname)) grounds.add(pathname); if (answer.status() > 399 && pathname.startsWith("/art/")) bad.push(pathname); });
  tab.on("pageerror", (error: Error) => bad.push(String(error)));
  const { port } = server.httpServer!.address() as { port: number };
  await tab.goto(`http://127.0.0.1:${port}/xem${isPhone ? "?pictures=small" : ""}`);
  await tab.evaluate(`(async () => {
    const { Scene } = await import("/src/world/scene.ts");
    window.errors = []; window.scene = new Scene();
    scene.session = new Proxy({ me: "me", settings: {} }, { get: (own, key) => (key in own ? own[key] : () => Promise.resolve()) });
    scene.onError = (error) => errors.push(String(error));
    await scene.start(document.querySelector("#host"));
  })()`);
  for (const [at, [x = 0, y = 0]] of spots.entries()) {
    const near = monsters.map((one, index) => ({ ...one, id: `c${index}`, x: x - 240 + index * 110, y: y + 60 + (index % 2) * 50, dir: index % 2 ? 4 : 0 }));
    await tab.evaluate(({ map, x, y, near, npcs, me }: any) => { const { scene } = window as any; scene.enter(map, x, y); scene.people([{ id: "me", name: "", look: me, x, y, dir: 0 }, ...near]); scene.npcs(npcs); }, { map: work.map, x, y, near, npcs, me: NOBODY });
    await tab.waitForTimeout(at ? 1800 : 4000);
    await tab.screenshot({ path: work.at("xem", `trong-client-${isPhone ? "dien-thoai" : "may-tinh"}-${at + 1}.png`) });
  }
  bad.push(...(await tab.evaluate("errors")));
  console.log("client", newest.split("/").pop(), "| ground", [...grounds].join(" "), "| errors", bad.length ? bad.join("; ") : "none", "| look at", work.at("xem", "."));
  if (bad.length) process.exitCode = 1;
  await browser.close();
  await server.close();
}
