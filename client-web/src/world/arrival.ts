/** What a new map waits for behind the loading screen: its files, the lists of who stands there, and all their pictures. Nothing here waits for ever. */
import { pause } from "../clock.ts";
import { sheetsComing, sheetsRead } from "./sheet.ts";

/** Who stands on a map comes in three answers of the server. An answer that stays away is not waited for longer than this. */
export type List = "people" | "npcs" | "bosses";
const LISTS: readonly List[] = ["people", "npcs", "bosses"];
const LISTS_LATE = 2500;
/** After this time the map shows with the pictures that are there; the others come as they are read. */
const LATEST = 10_000;
const [TRIES, BETWEEN] = [3, 700];

/** A file is asked for again when the network drops it. */
export async function fetchAgain(url: string, left = TRIES): Promise<Response> {
  try {
    const answer = await fetch(url);
    if (answer.status < 500 || left <= 1) return answer;
  } catch (error) { if (left <= 1) throw error; }
  await pause(BETWEEN);
  return fetchAgain(url, left - 1);
}

export class Arrival {
  private readonly before = sheetsComing();
  private missing: ReadonlySet<List> = new Set(LISTS);
  private told: () => void = () => undefined;
  private readonly lists = new Promise<void>((done) => { this.told = done; });
  /** Shows the map now, whatever is still missing: a fight begins. */
  hurry: () => void = () => undefined;
  private readonly hurried = new Promise<void>((done) => { this.hurry = done; });

  came(list: List): void {
    this.missing = new Set([...this.missing].filter((one) => one !== list));
    if (this.missing.size === 0) this.told();
  }
  /** Called when the ground is there and its things are asked for. */
  done(): Promise<void> { return Promise.race([this.all(), this.hurried, pause(LATEST)]); }
  private async all(): Promise<void> {
    await Promise.race([this.lists, pause(LISTS_LATE)]);
    await sheetsRead(this.before);
  }
}
