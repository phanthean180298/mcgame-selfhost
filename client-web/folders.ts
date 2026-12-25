/**
 * Everything the tools write goes outside the project folder. VS Code searches the whole project for every new js or ts file,
 * and thousands of new files at once have frozen the computer before.
 */
import { homedir } from "node:os";
import { join } from "node:path";

const HOME = process.env.CLIENT_WEB_FILES ?? join(homedir(), "Library/Caches/mcgame-client-web");
export const PICTURES = join(HOME, "public");
export const CACHE = join(HOME, "vite");
/** Original pictures written out to work on, and the finished sharper ones, which the packer takes in place of the originals. */
const ART = process.env.CLIENT_WEB_ART ?? join(homedir(), "Documents/mcgame-art");
export const SOURCES = join(ART, "goc");
export const SHARP = join(ART, "giao");
export const BUILT = join(HOME, "dist");
/** Pictures and places of the windows of the original (tools/original). */
export const ORIGINALS = join(HOME, "original");
