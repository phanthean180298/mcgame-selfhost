/** Pieces both talent windows share: a talent with its explanation, and a stone in a place. */
import type { Session } from "../game/session.ts";
import { numberOf } from "../game/hero.ts";
import { isSocket, nextOf, pageOf, type TalentData, type TalentRow } from "../game/petTalents.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { slot, type Item, type Quality } from "./frame.ts";

const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange"];
export const qualityOf = ([, , , , , , , place]: TalentRow): Quality => QUALITIES[pageOf(place)] ?? "common";
const line = (words: string, tone = ""): HTMLElement => make("p", `fact ${tone}`.trim(), words);

/** What a place or a stone gives now, and what the next step gives and needs. */
export function talentTip(data: TalentData, session: Session, id: number): HTMLElement | undefined {
  const row = data.rows[id];
  if (!row) return undefined;
  const [name, , level, words, worth] = row;
  const head = make("h3", "", name);
  head.dataset.quality = qualityOf(row);
  const isStone = worth > 0;
  const next = isStone ? undefined : nextOf(data, id);
  const [hero, points] = [numberOf(session.self, "level"), numberOf(session.self, "pvePoint")];
  return make("section", "about-item", head, line(`Cấp: ${level}`), ...words.split("\n").map((one) => line(one, "good")), ...(isStone ? [line(`Phân giải được ${number.format(worth)} điểm Anh Linh`, "soft")] : []),
    ...(next ? [line("Cấp sau:", "head"), ...next[3].split("\n").map((one) => line(one, "good")), line("Điều kiện thăng cấp:", "head"), line(`Nhân vật cấp ${next[6]}`, next[6] > hero ? "bad" : ""), ...(next[8] > 0 ? [line(`Điểm Anh Linh cần ${number.format(next[8])}`, next[8] > points ? "bad" : "")] : [])]
      : isStone ? [] : [line("Đã đạt cấp cao nhất", "good")]),
    ...(isSocket(row[7]) && !isStone && level === 0 ? [line(row[7] % 10 === 0 ? "Bốn ô đầu của trang phải có tổng cấp 20" : "Chín ô thường của trang phải có tổng cấp 35", "soft")] : []));
}
export function talentItem(data: TalentData, session: Session, id: number, count = 1): Item | undefined {
  const row = data.rows[id];
  return row && { name: row[0], picture: `/art/icons/${row[1]}`, quality: qualityOf(row), count, tip: () => talentTip(data, session, id) };
}
export const stoneSlot = (data: TalentData, session: Session, id: number | undefined, count: number, press?: () => void): HTMLButtonElement => slot(id ? talentItem(data, session, id, count) : undefined, press);
