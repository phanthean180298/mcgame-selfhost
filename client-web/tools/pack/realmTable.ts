/** The board of the Secret Realm: its ground, its 103 places and what stands on them, the dice and the traps. */
import type { RealmData } from "../../src/game/secretRealm.ts";
import { language, picture, wordsIn, type Save, type Share } from "./eventParts.ts";
import { rowsOf } from "./names.ts";

const [GROUND, FIRST_FACE, TRAY, FIRST_HOLD, FIRST_TRAP, FACES, TRAPS] = [4130220000630, 4130220000631, 4130220000637, 4140200100506, 14, 6, 4];
const plain = (words: string): string => words.replaceAll("\\n", "\n").trim();
export function packRealm(save: Save, share: Share): void {
  const [types, people] = [new Map(rowsOf("TBL_MEVENT_TYPE").map((row) => [row.id, row])), new Map(rowsOf("TBL_NPC").map((row) => [row.id, row]))];
  const places = rowsOf("TBL_MEVENT_MAP").toSorted((one, other) => Number(one.id) - Number(other.id)).map((row) => {
    const [[x, y, dir], type] = [row.pos!.split(",").map(Number) as [number, number, number], types.get(row.meventId)!];
    return { x, y, dir, look: Number(type.npcId) > 0 ? people.get(type.npcId)!.resCode! : "", tip: Number(type.npcId) > 0 ? plain(type.tip!) : "" };
  });
  save("data/secretRealm.json", JSON.stringify({
    ground: picture(GROUND, share), tray: picture(TRAY, share), faces: Array.from({ length: FACES }, (_, at) => picture(FIRST_FACE + at, share)),
    holds: Object.fromEntries(Array.from({ length: TRAPS }, (_, at) => [FIRST_TRAP + at, picture(FIRST_HOLD + at, share)])), places, words: wordsIn(language(), "SEC_TREA_HUNT"),
  } satisfies RealmData));
}
