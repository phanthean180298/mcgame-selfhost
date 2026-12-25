/** Things that ask for a name, a map or a yes before they are used, with the calls and words of the original. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

export type Question = "name" | "map" | "sure";
export interface Special { readonly asks: Question; readonly call: string; readonly words: string; readonly args: (answer: string, count: number) => readonly Value[]; /** Asks how many to give, too. */ readonly many?: true }

const byName = (call: string, words: string): Special => ({ asks: "name", call, words, args: (name) => [name.trim()] });
const TARGET = "Đối tượng dùng";
const seek = byName("useSeek", "Đối tượng dò tìm");
const track = byName("useTrack", TARGET);
const radar = byName("useRadar", "Tên NPC cần dò tìm");
const transport: Special = { asks: "map", call: "useTransport", words: "Chọn bản đồ", args: (map) => [Number(map), true] };
/** The server lets a leader take the whole group along, and anybody else goes alone. */
const groupTransport: Special = { asks: "map", call: "useTransportGroup", words: "Chọn bản đồ", args: (map) => [Number(map)] };

const gift = (id: number): Special => ({ asks: "name", call: "useIntimacyItem", words: "Tặng cho bạn bè", many: true, args: (name, count) => [name.trim(), count, id] });

const every = (special: Special, ...ids: readonly number[]): readonly (readonly [number, Special])[] => ids.map((id) => [id, special]);
export const SPECIALS: ReadonlyMap<number, Special> = new Map([
  ...every(seek, 1033, 1482), ...every(track, 1034, 1483, 2052), ...every(radar, 1397, 1484, 1615),
  ...every(transport, 1036, 1363, 2946, 1515), ...every(groupTransport, 2947, 2948, 2949, 2950, 3722, 4942, 4941),
  ...every(byName("useFootle", TARGET), 1405), ...every(byName("useAntiFootle", TARGET), 1406), ...every(byName("useFestFootle", TARGET), 2799),
  ...every(byName("useHalloweenCard", TARGET), 3553), ...every(byName("useSnowBall", TARGET), 3590),
  ...[1302, 1303, 1315, 32].map((id) => [id, gift(id)] as const),
  ...every(byName("changeNameByCard", "Tên mới (2 đến 12 ký tự)"), 2126),
  ...every({ asks: "sure", call: "changeCharSex", words: "Xác nhận đổi giới tính?", args: () => [] }, 2844),
  ...every({ asks: "sure", call: "unGroupAFK", words: "Xác nhận muốn dùng Sách Hồi Nhóm?", args: () => [null, false] }, 3552),
]);
export const LONGEST_NAME = 12;

/** The maps a transport thing reaches: those the map table marks for it. */
export const REACHED: readonly number[] = [...Array.from({ length: 44 }, (_, index) => index + 1), 55, 56, 57, 58, 61, 67, 70, 71, 88, 525, 2000];

/** What a search found, as the server tells it. */
export const FINDINGS: Readonly<Record<string, (value: Value | undefined) => string | undefined>> = {
  onCharPos: (value) => {
    const { name, line, mName, x, y } = dict(value);
    return name === undefined ? "Người chơi không online, không thể dò tìm!" : `Người chơi: ${String(name)} đang ở kênh ${String(line)} tại ${String(mName)}. Tọa độ là: ${String(x)}, ${String(y)}`;
  },
  onNpcPos: (value) => {
    const [found] = listOf(value).map(dict);
    return found === undefined ? "Không tìm thấy NPC trên ở kênh này." : `${String(found.name)} đang ở ${String(found.mName ?? `bản đồ ${String(found.posMapId)}`)}. Tọa độ là: ${String(found.posX)}, ${String(found.posY)}`;
  },
  onTrack: (value) => (value === false ? "Người chơi này không online." : undefined),
};

/** With this book monsters also come to a player who stands still. */
export const FIGHTS_WHILE_STILL = 1203;
