/** The boards of "Xếp hạng" as in the original (ActivePanel): which columns each has, what is asked for it, and how its rows read. */
import type { Value } from "../net/channel.ts";
import { dict, listOf, type Dict } from "./battle.ts";

export type Column = readonly [name: string, field: string, width: number];
export interface Board { readonly name: string; readonly what: string; readonly columns: readonly Column[] }
export interface Place { readonly name: string; readonly wide: number; readonly boards: readonly Board[] }

const THIRD = 154.7;
const people = (what: string, value: string, name = ""): Board => ({ name, what, columns: [["Tên", "name", THIRD], ["Bang", "guild", THIRD], [value, "value", THIRD]] });
const floors = (name: string, what: string): Board => ({ name, what, columns: [["Tên", "name", 116], ["Số tầng khiêu chiến", "bossIndex", 116], ["Số lượt", "roundNum", 116], ["Cấp độ bình quân", "level", 116]] });
export const [COUPLES, GUILDS, FLOORS_HERE, FLOORS_ALL, RACE] = ["marriage", "guildWarRank", "floorsHere", "floorsAll", "treasureHunt"] as const;
export const COUPLES_ON_PAGE = 12;

/** The nine tabs of the first row and the one below them. A tab with several boards has small tabs of its own. */
export const PLACES: readonly Place[] = [
  { name: "Ch.tích", wide: 51, boards: [people("expBattle", "Chiến tích")] },
  { name: "Cấp", wide: 51, boards: [people("exp", "Cấp độ")] },
  { name: "Tài sản", wide: 51, boards: [people("money", "Bạc")] },
  { name: "Nhân khí", wide: 51, boards: [people("pop", "Nhân khí", "Tổng"), people("popMonth", "Nhân khí", "Tháng"), people("popWeek", "Nhân khí", "Tuần")] },
  { name: "Người yêu", wide: 51, boards: [{ name: "", what: COUPLES, columns: [["Chồng", "maleName", 123.7], ["Vợ", "femaleName", 123.7], ["Loại hôn lễ", "type", 68.1], ["Đánh giá quý giá", "luxtime", 61.9], ["Thời gian kết hôn", "time", 86.6]] }] },
  { name: "Đấu trường giác đấu", wide: 51, boards: [people("totalBp", "Số lần chiến thắng", "Tổng"), people("lastWeekBp", "Số lần chiến thắng", "Tuần")] },
  { name: "Thành tựu", wide: 51, boards: [people("achPoint", "Điểm thành tựu")] },
  { name: "Bang hội chiến", wide: 51, boards: [{ name: "", what: GUILDS, columns: [["Số bang", "gid", 64.2], ["Cấp độ", "level", 39.5], ["Tên Bang", "guildName", 98.7], ["Bang chủ", "ln", 98.7], ["Số lần thắng", "winNum", 64.2], ["Thời gian tích lũy", "totalTime", 98.7]] }] },
  { name: "Kiếp nạn Vô Ưu", wide: 51, boards: [floors("Xếp hạng trên server", FLOORS_HERE), floors("Xếp hạng liên server", FLOORS_ALL)] },
  { name: "Ảo Cảnh Tầm Bảo", wide: 78, boards: [{ name: "", what: RACE, columns: [["Tên", "name", 147.1], ["Hạng", "rank", 90.5], ["Thời gian đến tầng 20", "time", 226.3]] }] },
];

const WEDDINGS: Readonly<Record<number, string>> = { 1: "Thường", 2: "Cao cấp", 3: "Quý giá" };
const [HOUR, MINUTE] = [3600, 60];
/** "2h5m10s", without the parts that are nothing. */
export function spanWords(seconds: number): string {
  const parts = [[Math.floor(seconds / HOUR), "h"], [Math.floor((seconds % HOUR) / MINUTE), "m"], [seconds % MINUTE, "s"]] as const;
  return parts.filter(([count]) => count > 0).map(([count, unit]) => `${count}${unit}`).join("");
}
/** The rows of the two boards of the nine floors lie under 1 and 2 of one answer. */
export function rowsOf(what: string, answer: Value | undefined): readonly Dict[] {
  if (what === GUILDS) return listOf(answer).map(dict);
  if (what === FLOORS_HERE || what === FLOORS_ALL) {
    const [place, order, sign] = what === FLOORS_HERE ? [1, "rank", 1] as const : [2, "totalSec", -1] as const;
    const part = Array.isArray(answer) ? answer[place] : dict(answer)[place];
    return listOf(dict(part).rankObj).map(dict).sort((one, two) => sign * (Number(one[order]) - Number(two[order])));
  }
  return listOf(dict(answer).data).map(dict);
}
export function cellOf(what: string, field: string, row: Dict, place: number): string {
  const value = row[field];
  if (what === RACE && field === "rank") return String(value ?? place + 1);
  if (what === RACE && field === "time" && typeof value === "number") { const at = new Date(value); return `${at.getHours()}:${at.getMinutes()}:${at.getSeconds()}`; }
  if (what === COUPLES && field === "type") return WEDDINGS[Number(value)] ?? "";
  if (what === COUPLES && field === "time") return String(value ?? "").slice(0, 10);
  if (what === GUILDS && field === "totalTime") return spanWords(Number(value) || 0);
  return String(value ?? "");
}
