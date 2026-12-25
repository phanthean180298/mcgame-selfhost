/**
 * Everything the tools write goes outside the project folder. VS Code searches the whole project for every new js or ts file,
 * and thousands of new files at once have frozen the computer before.
 */
import { homedir } from "node:os";
import { join } from "node:path";

const HOME = process.env.CLIENT_WEB_FILES ?? join(homedir(), "Library/Caches/mcgame-client-web");
export const PICTURES = join(HOME, "public");
export const CACHE = join(HOME, "vite");
export const BUILT = join(HOME, "dist");
