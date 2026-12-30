/**
 * Copies original pictures into the packed art. A file that `pnpm pictures redrawn` put there stays as it is, whichever table asks for it:
 * the icons in another hue are painted from the files that lie there, so an old portrait would live on in them even after the redrawn ones are laid on top again.
 */
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** What the redrawn pictures have replaced, by the list they leave beside the art. */
export function redrawnIn(out: string): ReadonlySet<string> {
  const list = join(out, "redrawn.json");
  return new Set(existsSync(list) ? (JSON.parse(readFileSync(list, "utf8")) as { readonly files: readonly string[] }).files : []);
}
/** Shares the bytes with the original file where the disk can do that, so unchanged pictures take no extra room. A sharper picture goes first, whichever table asks for it. */
export function copier(out: string, sharper: (name: string) => string | undefined): (name: string, from: string) => void {
  const redrawn = redrawnIn(out);
  return (name, from) => {
    const to = join(out, name);
    if (redrawn.has(name) && existsSync(to)) return;
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(sharper(name.replace(/\.\w+$/, "")) ?? from, to, constants.COPYFILE_FICLONE);
  };
}
