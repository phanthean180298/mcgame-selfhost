/** Looking for a partner, proposals and the wedding hall (MarriageManagerPanel, WeddingBookPanel). */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import { CLASSES } from "./hero.ts";
import type { Session } from "./session.ts";

export const [MIN_LEVEL, NOTICE_SILVER, LONGEST_WORDS] = [30, 1_000_000, 200] as const;
/** The original shows no more notices than this; those paid to stand first are never left out. */
const MOST_NOTICES = 50;
const NOTICE = 0;
const PROPOSAL = 1;
export const Answer = { none: 0, yes: 1, no: 2 } as const;
const SEXES = ["Nam", "Nữ"] as const;
const QUARTER = 15 * 60_000;

export interface Single { readonly id: string; readonly name: string; readonly clan: string; readonly sex: number; readonly sexName: string; readonly level: string; readonly online: boolean; readonly words: string; readonly liked: number }
export interface Proposal extends Single { readonly request: number; readonly answer: number }
export interface Own { readonly notice: string; readonly received: readonly Proposal[]; readonly news: readonly string[] }
export interface Hall { readonly host: string; readonly couple: string; readonly line: number; readonly at: number; readonly invited: boolean; readonly isOwn: boolean }

function singleOf(value: Value, name: string): Single {
  const { cid, classId, gender, level, online, content, pop } = dict(value);
  const sex = Number(gender ?? 0);
  return { id: String(cid ?? ""), name, clan: CLASSES[Number(classId ?? 0)] ?? "", sex, sexName: SEXES[sex] ?? "", level: String(level ?? ""), online: Boolean(online), words: String(content ?? ""), liked: Number(pop ?? 0) };
}
/** Those who paid for a place at the top come first, then the newest. */
export function singlesOf(value: Value): readonly Single[] {
  const rows = listOf(value).map((row) => ({ row, top: Number(dict(row).flag ?? 0) !== 0, at: Number(dict(row).addDate ?? 0) }));
  const newest = rows.toSorted((a, b) => b.at - a.at);
  const top = newest.filter((one) => one.top);
  return [...top, ...newest.filter((one) => !one.top).slice(0, Math.max(0, MOST_NOTICES - top.length))].map(({ row }) => singleOf(row, String(dict(row).name ?? "")));
}
const two = (count: number): string => String(count).padStart(2, "0");
export function timeOf(at: number): string {
  const day = new Date(at);
  return `${two(day.getMonth() + 1)}.${two(day.getDate())} ${two(day.getHours())}:${two(day.getMinutes())}`;
}
const ENDS: Readonly<Record<number, string>> = { [Answer.yes]: " Được tiếp nhận.", [Answer.no]: " Bị từ chối." };
export function ownOf(value: Value, me: string): Own {
  const rows = listOf(value).map((row) => ({ row, about: dict(row) }));
  const notice = rows.find(({ about }) => Number(about.type) === NOTICE && String(about.cid) === me);
  const proposals = rows.filter(({ about }) => Number(about.type) === PROPOSAL);
  const names = (name: Value | undefined): readonly string[] => String(name ?? "").split("|");
  return {
    notice: String(notice?.about.content ?? ""),
    received: proposals.filter(({ about }) => String(about.targetId) === me).map(({ row, about }) => ({ ...singleOf(row, names(about.name)[0] ?? ""), request: Number(about.id), answer: Number(about.flag ?? 0) })),
    news: proposals.filter(({ about }) => String(about.cid) === me).map(({ about }) => `[${timeOf(Number(about.addDate ?? 0))}]:\n đã cầu hôn {#00FF00|${names(about.name)[1] ?? ""}}${ENDS[Number(about.flag ?? 0)] ?? ""}`),
  };
}
export const hallsOf = (value: Value, me: string): readonly Hall[] => listOf(value).filter(Boolean).map((row) => {
  const { cid, cname, pid, pname, line, date, flag } = dict(row);
  return { host: String(cid), couple: `${String(cname ?? "")},${String(pname ?? "")}`, line: Number(line ?? 0), at: Number(date ?? 0), invited: Number(flag ?? 0) !== 0, isOwn: String(cid) === me || String(pid) === me };
});
/** The first time a hall can be booked for. */
export const soonest = (now: number): Date => new Date(now + QUARTER);

const News = { start: 117, booked: 118, rings: 119 } as const;
/** What everybody reads when a wedding is booked, starts, or the rings are given. */
export function newsOf(value: Value): string | undefined {
  const { t, n, h, m, l, n1, n2 } = dict(value);
  if (Number(t) === News.booked) return `${String(n)} đã đặt trước lễ đường hôn lễ, lễ đường sẽ mở cửa sau ${Number(h) > 0 ? `${String(h)} giờ ` : ""}${String(m)} phút ở kênh ${Number(l) + 1}`;
  if (Number(t) === News.start) return `Hôn lễ của ${String(n1)} và ${String(n2)} dưới sự chủ trì của Tộc Trưởng Bối Tư đã chính thức bắt đầu, chúng ta hãy cùng chúc cho đôi trẻ được mãi mãi hạnh phúc, bách niên giai lão!`;
  if (Number(t) === News.rings) return `${String(n1)} và ${String(n2)} đã trao nhẫn cưới cho nhau, thề nguyện mãi mãi bên nhau!`;
  return undefined;
}
/** What the elder asks the groom and the bride, the names in green. */
export const vow = (own: string, other: string, isGroom: boolean): string => {
  const [as, them] = isGroom ? ["vợ", "cô ấy"] : ["chồng", "anh ấy"];
  return `{#00FF00|${own}}, con có đồng ý tiếp nhận {#00FF00|${other}} làm người ${as} hợp pháp của mình, cùng sống chung với ${them}, sẽ mãi mãi yêu thương, tôn trọng, an ủi, bảo vệ và chung thủy với ${them}, cho đến khi cái chết chia lìa cả hai không?`;
};

export interface Couple { readonly spouse: string; readonly day: string; readonly kind: string }
const WEDDINGS: Readonly<Record<number, string>> = { 1: "Thường", 2: "Cao cấp", 3: "Quý giá" };
export function coupleIn(rows: Value | undefined, me: string): Couple | undefined {
  const own = listOf(rows).map(dict).find(({ maleName, femaleName }) => [maleName, femaleName].some((name) => String(name ?? "") === me));
  if (!own) return undefined;
  const kind = WEDDINGS[Number(own.type ?? 0)] ?? "";
  return { spouse: String((String(own.maleName ?? "") === me ? own.femaleName : own.maleName) ?? ""), day: kind ? String(own.time ?? "").slice(0, 10) : "", kind };
}
/** The server tells the spouse only in the list of all couples, page by page. */
export async function coupleOf(session: Pick<Session, "ask" | "self">): Promise<Couple | undefined> {
  const me = String(session.self.name ?? "");
  for (let page = 0, seen = 0, all = 1; seen < all; page += 1) {
    const answer = dict(await session.ask("getCoupleRank", page));
    const rows = listOf(answer.data);
    const couple = coupleIn(rows, me);
    if (couple || rows.length === 0) return couple;
    [seen, all] = [seen + rows.length, Number(answer.num ?? 0)];
  }
  return undefined;
}
