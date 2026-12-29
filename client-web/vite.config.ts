/** Dev and preview both run on this computer only. Generated files live outside the project, see folders.ts. */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { bridge } from "./tools/bridge/plugin.ts";
import { tellMissingArt } from "./tools/missingArt.ts";
import { BUILT, CACHE, PICTURES } from "./folders.ts";

const pathOf = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url));
mkdirSync(PICTURES, { recursive: true });

/** The packed version needs the same road to the game server as the dev version. */
function bridgeBoth(): Plugin {
  const { configureServer } = bridge();
  const attach = configureServer as unknown as (server: { httpServer: unknown }) => void;
  return { name: "game-server-bridge", configureServer: attach as never, configurePreviewServer: attach as never };
}

const missingArt = (): Plugin => ({ name: "missing-art", configureServer: tellMissingArt(PICTURES) as never, configurePreviewServer: tellMissingArt(PICTURES) as never });

/** The packed version shows the same prepared pictures without a second copy on the disk. A junction is the kind of link that Windows allows without extra rights; other systems ignore the word. */
const linkPictures = (): Plugin => ({ name: "link-pictures", apply: "build", closeBundle: () => { if (!existsSync(join(BUILT, "art"))) symlinkSync(join(PICTURES, "art"), join(BUILT, "art"), "junction"); } });

/** The packer of the styles writes "border-image: none" with nothing after the colon, and a browser then keeps the frame. The longer name comes through whole. */
const keepFrameless = (): Plugin => ({
  name: "keep-frameless", apply: "build", enforce: "pre",
  transform: (code, id) => (id.split("?")[0]!.endsWith(".css") ? { code: code.replace(/border-image:\s*none/g, "border-image-source: none"), map: null } : undefined),
});

const DAY = 24 * 60 * 60 * 1000;
/** A page that is still open asks for the files of its own build, so those stay for a day after a newer one. */
const dropOldFiles = (): Plugin => ({
  name: "drop-old-files", apply: "build",
  writeBundle: (_, bundle) => {
    const assets = join(BUILT, "assets");
    for (const file of readdirSync(assets)) if (!(`assets/${file}` in bundle) && Date.now() - statSync(join(assets, file)).mtimeMs > DAY) rmSync(join(assets, file));
  },
});

export default defineConfig({
  appType: "mpa",
  cacheDir: CACHE,
  publicDir: PICTURES,
  build: { outDir: BUILT, emptyOutDir: false, copyPublicDir: false },
  server: { host: "127.0.0.1", port: 5190, strictPort: true, fs: { allow: [pathOf("."), PICTURES, CACHE] } },
  preview: { host: "127.0.0.1", port: 5191, strictPort: true },
  plugins: [keepFrameless(), missingArt(), bridgeBoth(), linkPictures(), dropOldFiles()],
});
