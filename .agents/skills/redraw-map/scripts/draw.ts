/** Draws pictures with ChatGPT through the Codex program on this computer. Only after the owner said yes to it for this map. */
import { spawn } from "node:child_process";
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { inTurns, type Work } from "./shared.ts";

/** More at once gives no more speed and wakes the usage limit. */
const AT_ONCE = 4;
const BLANK = "???";

/** Each job is name=reference: the drawn thing, and the picture that gives the style (absolute, or inside the work folder). */
export async function drawAll(work: Work, jobs: readonly string[]): Promise<void> {
  await inTurns(jobs, AT_ONCE, async (job) => {
    const [name, style] = job.split("=") as [string, string | undefined];
    const out = work.at("ra", `${name}.png`);
    if (existsSync(out)) return console.log(name, "kept (move the old picture away to draw it again)");
    const promptFile = [work.at("loi", `${name}.txt`), work.at("loi", `${name.replace(/-.*/, "")}.txt`)].find((file) => existsSync(file));
    if (!promptFile) return console.log(name, "has no prompt");
    const prompt = readFileSync(promptFile, "utf8");
    if (prompt.includes(BLANK)) return console.log(name, `still has ${BLANK} in its prompt`);
    const pictures = [work.at("mau", `${name}.png`), ...(style ? [style.startsWith("/") ? style : work.at(style)] : [])];
    const answer = await ask(work, name, prompt, pictures);
    const folder = join(homedir(), ".codex/generated_images", /"thread_id":"([^"]+)"/.exec(answer)?.[1] ?? "-");
    const made = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith(".png")).map((file) => join(folder, file)).sort((one, two) => statSync(two).mtimeMs - statSync(one).mtimeMs)[0] : undefined;
    if (made) { copyFileSync(made, out); return console.log(name, "drawn"); }
    process.exitCode = 1;
    console.log(name, "FAILED", /limit/i.test(answer) ? "(usage limit? stop, tell the owner, buy nothing)" : "", answer.slice(-400));
  });
}
function ask(work: Work, name: string, prompt: string, pictures: readonly string[]): Promise<string> {
  const empty = work.at("trong", ".");
  mkdirSync(empty, { recursive: true });
  return new Promise((done) => {
    const codex = spawn("codex", ["exec", "--ephemeral", "--ignore-user-config", "--skip-git-repo-check", "-s", "read-only", "-C", empty, "--json", ...pictures.flatMap((file) => ["-i", file]), "-"]);
    const log = createWriteStream(work.at("nhat-ky", `${name}.jsonl`));
    let words = "";
    for (const stream of [codex.stdout, codex.stderr]) stream.on("data", (part: Buffer) => { words += String(part); log.write(part); });
    codex.on("close", () => { log.end(); done(words); });
    codex.on("error", (error) => done(String(error)));
    codex.stdin.end(prompt);
  });
}
