/** The land of a guild: its kinds of buildings with their costs and gains, who builds at which place, and the skills a guild can open. */
import type { GuildSkill, Kind, LandData } from "../../src/game/guildLand.ts";
import { picture, type Save, type Share } from "./eventParts.ts";
import { rowsOf } from "./names.ts";

const GUILD_MAP = "49";
/** Skills of a guild have this use in the table of the original. */
const OF_A_GUILD = 4;
const PROPS = [1, 2, 3, 4];
type Row = ReturnType<typeof rowsOf>[number];

const kindOf = (row: Row, share: Share): Kind => ({
  id: Number(row.id), name: row.name!, family: row.codeName!, level: Number(row.level), group: Number(row.type), look: row.resCode!, picture: row.iconCode ? picture(row.iconCode, share) : "",
  words: row.description ?? "", costs: [row.moneyCost, row.expCost, row.genMCost, row.rareMCost, row.spMCost].map((cost) => Number(cost ?? 0)), care: Number(row.maintainCost ?? 0),
  gains: PROPS.map((at) => [Number(row[`prop${at}`]), Number(row[`prop${at}Value`])] as const).filter(([prop]) => prop > 0), needs: (row.preBuilding ?? "").split("|").filter(Boolean).map(Number),
});
/** The levels above the last open one have another family name and stay closed, as in the original. */
function skillsOf(share: Share): readonly GuildSkill[] {
  const all = rowsOf("TBL_SKILL").filter(({ useEnv }) => Number(useEnv) === OF_A_GUILD);
  return all.filter(({ level }) => Number(level) === 1).toSorted((one, two) => Number(one.id) - Number(two.id)).map((first) => ({
    name: first.name!, picture: picture(first.iconCode!, share),
    steps: all.filter(({ codeName }) => codeName === first.codeName).toSorted((one, two) => Number(one.level) - Number(two.level)).map(({ id, guildDevExp, guildDevMoney }) => [Number(id), Number(guildDevExp), Number(guildDevMoney)] as const),
  }));
}
export function packGuildLand(save: Save, share: Share): void {
  const builders = Object.fromEntries(rowsOf("TBL_NPC").filter(({ posMapId, qid }) => String(posMapId) === GUILD_MAP && Number(qid) > 0).map(({ id, qid }) => [Number(qid), Number(id)]));
  const data: LandData = { kinds: Object.fromEntries(rowsOf("TBL_BUILDING").map((row) => [row.id!, kindOf(row, share)])), builders, skills: skillsOf(share) };
  save("data/guildLand.json", JSON.stringify(data));
  console.log(Object.keys(data.kinds).length, "kinds of buildings,", Object.keys(builders).length, "builders,", data.skills.length, "skills of guilds");
}
