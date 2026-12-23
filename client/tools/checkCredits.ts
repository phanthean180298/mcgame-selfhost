import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { Plugin } from "vite";

const REQUIRED = ["file", "title", "author", "made", "licence", "source"] as const;
const BANNED = [/vua\s*pháp\s*thuật/iu, /magic\s*campus/iu];
const CREDITS = "credits.json";

function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesIn(join(folder, entry.name)) : [join(folder, entry.name)],
  );
}

function fontPackages(clientRoot: string): string[] {
  const manifest = JSON.parse(readFileSync(join(clientRoot, "package.json"), "utf8")) as Record<string, object>;
  return Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })
    .filter((name) => name.startsWith("@fontsource"))
    .map((name) => `npm:${name}`);
}

/** Every asset needs a full record of who made it and under what licence. Returns what is wrong. */
export function creditProblems(packRoot: string, clientRoot: string): string[] {
  const { assets } = JSON.parse(readFileSync(join(packRoot, CREDITS), "utf8")) as {
    assets: Record<string, string>[];
  };
  const files = filesIn(packRoot).map((file) => relative(packRoot, file)).filter((file) => file !== CREDITS);
  const needed = [...files, ...fontPackages(clientRoot)];
  const recorded = new Set(assets.map((asset) => asset.file));
  return [
    ...needed.filter((file) => !recorded.has(file)).map((file) => `${file}: no record in ${CREDITS}`),
    ...assets.filter((asset) => !needed.includes(asset.file ?? "")).map((asset) => `${asset.file}: recorded but missing`),
    ...assets.flatMap((asset) =>
      REQUIRED.filter((field) => !asset[field]?.trim()).map((field) => `${asset.file}: ${field} is empty`),
    ),
    ...files
      .filter((file) => BANNED.some((name) => name.test(readFileSync(join(packRoot, file), "utf8"))))
      .map((file) => `${file}: uses a name that belongs to another game`),
  ];
}

export function checkCredits(packRoot: string, clientRoot: string): Plugin {
  return {
    name: "check-credits",
    apply: "build",
    buildStart() {
      const problems = creditProblems(packRoot, clientRoot);
      if (problems.length > 0) this.error(`Content pack is not ready to ship:\n${problems.join("\n")}`);
    },
  };
}
