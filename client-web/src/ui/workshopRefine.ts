/** Refining a second magic weapon: three lines that are opened one after the other, locked, and rolled again. */
import type { Bonus, Owned } from "../game/items.ts";
import { bagOf } from "../game/workshop.ts";
import { BATCH, lineColor, LINES, lineTop, OPEN_COST, refineProblem, refineStones, Stone, STONE_PRICE, type Lines, type MagicWorkshop } from "../game/workshopMagic.ts";
import { label, type Bench } from "./bench.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { bonusWords } from "./itemView.ts";
import { at, tick } from "./original.ts";
import { type Draw, type GearPlace } from "./workshopParts.ts";

const COLORS = ["green", "blue", "purple", "orange"] as const;
const [OLD_TOP, NEW_TOPS] = [175, [261, 285, 311]];
const NONE = Array.from({ length: LINES }, () => false);

function lineOf(line: Bonus): HTMLElement {
  const words = make("p", "work-refined", bonusWords(line));
  words.dataset.quality = COLORS[lineColor(line)]!;
  words.append(make("small", "soft", line[1] >= lineTop(line) ? " tối đa" : ` / ${number.format(lineTop(line))}`));
  return words;
}

export function refineWork(bench: Bench, magic: MagicWorkshop, draw: () => void, weaponPlace: GearPlace): Draw {
  let known: { readonly weapon: number; readonly now?: Lines } = { weapon: 0 };
  let news: Lines | undefined;
  let locks: readonly boolean[] = NONE;
  let buys = false;
  const read = (piece: Owned): Lines | undefined => {
    if (known.weapon === piece.id) return known.now;
    known = { weapon: piece.id };
    [news, locks] = [undefined, NONE];
    magic.lines(piece.id).then((now) => { if (known.weapon === piece.id) { known = { weapon: piece.id, now }; draw(); } }, (error: unknown) => { known = { weapon: 0 }; bench.tell(wordsOf(error)); });
    return undefined;
  };
  const keep = (piece: Owned, option: number, chosen: Lines): void => bench.run(async () => {
    await magic.keepLines(option);
    [known, news] = [{ weapon: piece.id, now: chosen }, undefined];
    bench.tell("Đã lưu thuộc tính mới.");
  });
  /** The ten results stand beside the window. The one that is pressed stays. */
  const choose = (piece: Owned, all: readonly Lines[]): void => bench.tip(make("section", "picks", make("h3", "", "Chọn một kết quả"), ...all.map((lines, index) => {
    const one = make("button", "plate work-result", ...lines.flatMap((line) => (line ? [lineOf(line)] : [])));
    one.type = "button";
    one.addEventListener("click", () => { bench.closeTip(); keep(piece, index, lines); });
    return one;
  }), button("Không lấy kết quả nào", "plain", bench.closeTip)));

  return (piece) => {
    const problem = piece ? refineProblem(piece, bench.craft) : "Hãy đặt thần khí phụ xanh lam đã khóa vào ô.";
    const now = piece && !problem ? read(piece) : undefined;
    const have = bagOf(bench.session.things, (one) => one.template === Stone.refine).reduce((sum, { count }) => sum + count, 0);
    const stones = now ? refineStones(now, locks) : 0;
    const sent = locks.map((lock, index) => lock || !now?.[index]);
    const ready = (rolls: number): boolean => stones > 0 && (buys || have >= stones * rolls);
    const box = (inside: HTMLElement | undefined, top: number): HTMLElement => at(make("div", "field work-line-box", ...(inside ? [inside] : [])), 204, top, 220, 20);
    const line = (index: number): readonly HTMLElement[] => {
      const [old, fresh, top] = [now?.[index], news?.[index], OLD_TOP + index * 24];
      const open = (): void => bench.ask(`Cần ${OPEN_COST} vàng kích hoạt thuộc tính`, "Kích hoạt", () => bench.run(async () => { await magic.open(piece!.id, index); known = { weapon: 0 }; }));
      const side = !now ? [] : old ? [at(tick("Khóa", locks[index]!, () => { locks = locks.map((lock, one) => (one === index ? !lock : lock)); news = undefined; draw(); }), 428, top, 52, 20)]
        : [bench.action("K.hoạt", index === 0 || Boolean(now[index - 1]) || "Hãy kích hoạt dòng phía trên trước.", 428, top, 45, open)];
      return [box(old && lineOf(old), top), ...side, box(fresh && lineOf(fresh), NEW_TOPS[index]!)];
    };
    const roll = (): void => bench.run(async () => { news = await magic.refine(piece!.id, sent, buys); });
    const many = (): void => bench.run(async () => { const all = await magic.refineMany(piece!.id, sent, buys); news = undefined; choose(piece!, all); });
    const lacks = (rolls: number): true | string => problem ?? (!now ? "Đang xem thuộc tính..." : stones === 0 ? "Hãy kích hoạt một thuộc tính trước." : ready(rolls) || "Không đủ Đá Tẩy Luyện.");
    return [
      bench.guide("magicRefine", 115, 70, 355, 100), label("Th.Tính Gốc", 113, 176, 80, "light"), weaponPlace(piece, 117, 210), ...Array.from({ length: LINES }, (_, index) => line(index)).flat(), label("Thuộc tính mới", 113, 266, 87, "light"),
      label(`Đá Tẩy Luyện: ${have}`, 137, 334), label(now ? `Đá cần: ${stones}` : "", 270, 334), at(tick("Tự mua đá", buys, () => { buys = !buys; draw(); }), 117, 351, 100, 26),
      bench.action("Lưu", news !== undefined || "Chưa có thuộc tính mới.", 221, 354, 40, () => keep(piece!, 0, news!)), bench.action("Tẩy", lacks(1), 306, 354, 40, roll),
      bench.action("Tẩy H.Loạt", lacks(BATCH), 395, 354, 70, () => bench.ask(`Tẩy ${BATCH} lần cùng lúc, cần ${stones * BATCH} Đá Tẩy Luyện (đá thiếu mua giá ${STONE_PRICE} vàng nếu đã chọn tự mua). Chỉ VIP mới dùng được.`, "Tẩy", many))];
  };
}
