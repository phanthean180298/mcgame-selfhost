/** The bounty board (CallBoardPanel). Each place keeps its number, a taken one stays empty. */
import { dict } from "./battle.ts";
import { plain } from "./talk.ts";
import type { Session } from "./session.ts";
import type { Value } from "../net/channel.ts";

export interface Bounty { readonly place: number; readonly quest: number; readonly name: string; readonly color: number }
export interface Banner { readonly item: number; readonly left: number; readonly top: number; readonly words: string; readonly missing: string }
export const MOST_QUESTS = 25;
export const REFRESHES = 4;
const tell = (kind: string, colour: string): Pick<Banner, "words" | "missing"> => ({ words: `Dùng Đông Huyền Lệnh Kỳ${kind} làm mới sẽ lập tức nhận được nhiệm vụ ${colour}`, missing: `Không đủ Đông Huyền Lệnh Kỳ${kind}` });
/** In the order the server counts them. The original wrote "màu trắng" for every colour. */
export const BANNERS: readonly Banner[] = [
  { item: 731, left: 103, top: 288, ...tell("", "các màu") }, { item: 1330, left: 39, top: 257, ...tell(" (trắng)", "màu trắng") }, { item: 1331, left: 71, top: 257, ...tell(" (xanh)", "màu xanh") },
  { item: 1332, left: 103, top: 257, ...tell(" (lam)", "màu lam") }, { item: 1333, left: 39, top: 288, ...tell(" (tím)", "màu tím") }, { item: 1335, left: 71, top: 288, ...tell(" (cam)", "màu cam") },
];

export function bountiesOf(value: Value | undefined): readonly Bounty[] {
  const rows = Array.isArray(value) ? value.map((one, place) => [place, one] as const) : Object.entries(dict(value)).map(([place, one]) => [Number(place), one] as const);
  return rows.filter(([, one]) => one).map(([place, one]) => { const { id, c, data } = dict(one); return { place, quest: Number(id), name: plain(dict(data).name), color: Number(c) || 0 }; });
}
export class Bounties {
  list: readonly Bounty[] = [];
  constructor(private readonly session: Session) {}
  async load(): Promise<void> { this.read(await this.session.ask("initCB")); }
  async refresh(banner: number): Promise<void> { this.read(await this.session.ask("initCBByItem", banner)); }
  async take(bounty: Bounty): Promise<void> {
    if (this.session.quests.size >= MOST_QUESTS) throw new Error("Nhiệm vụ nhận đã đạt đến giới hạn!");
    const { f, info } = dict(await this.session.ask("takeCBQuest", bounty.place));
    if (f !== true) throw new Error(typeof info === "string" ? `Chưa nhận được: ${info}.` : "Chưa nhận được nhiệm vụ.");
    this.list = this.list.filter((one) => one !== bounty);
  }
  private read(answer: Value | undefined): void {
    const { f, t, info, data } = dict(answer);
    if (f === true) { this.list = bountiesOf(data); return; }
    if (t === 1) throw new Error(`Số lần làm mới đã vượt quá giới hạn, 1 ngày chỉ có thể làm mới tối đa ${REFRESHES} lần!`);
    if (t === 2) throw new Error("Bạn không có Đông Huyền Lệnh Kỳ tương ứng!");
    throw new Error(typeof info === "string" ? `Chưa mở được bảng: ${info}.` : "Chưa mở được bảng nhiệm vụ.");
  }
}
