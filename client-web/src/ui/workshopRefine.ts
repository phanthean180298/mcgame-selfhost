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
import { middle, type Draw, type GearPlace } from "./workshopParts.ts";

const COLORS = ["green", "blue", "purple", "orange"] as const;
const NONE = Array.from({ length: LINES }, () => false);

function lineOf(line: Bonus | undefined, empty: string): HTMLElement {
  const words = make("p", "work-refined", line ? bonusWords(line) : empty);
  if (!line) return words;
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
    const one = make("button", "plate work-result", ...lines.flatMap((line) => (line ? [lineOf(line, "")] : [])));
    one.type = "button";
    one.addEventListener("click", () => { bench.closeTip(); keep(piece, index, lines); });
    return one;
  }), button("Không lấy kết quả nào", "plain", bench.closeTip)));

  return (piece) => {
    const problem = piece ? refineProblem(piece, bench.craft) : "Đặt thần khí phụ xanh lam đã khóa vào ô.";
    const now = piece && !problem ? read(piece) : undefined;
    const have = bagOf(bench.session.things, (one) => one.template === Stone.refine).reduce((sum, { count }) => sum + count, 0);
    const stones = now ? refineStones(now, locks) : 0;
    const sent = locks.map((lock, index) => lock || !now?.[index]);
    const ready = (rolls: number): boolean => stones > 0 && (buys || have >= stones * rolls);
    const line = (index: number): readonly HTMLElement[] => {
      const [old, top] = [now?.[index], 102 + index * 26];
      const open = (): void => bench.ask(`Cần ${OPEN_COST} vàng kích hoạt thuộc tính`, "Kích hoạt", () => bench.run(async () => { await magic.open(piece!.id, index); known = { weapon: 0 }; }));
      const side = old ? at(tick("Khóa", locks[index]!, () => { locks = locks.map((lock, one) => (one === index ? !lock : lock)); news = undefined; draw(); }), 306, top, 60)
        : at(bench.action("K.hoạt", "main", now !== undefined && (index === 0 || Boolean(now[index - 1])), open), 304, top - 3, 60);
      return [at(lineOf(old, now ? "Chưa kích hoạt" : "-"), 88, top, 212), side, at(lineOf(news?.[index], "-"), 88, 192 + index * 22, 212)];
    };
    const roll = (): void => bench.run(async () => { news = await magic.refine(piece!.id, sent, buys); });
    const many = (): void => bench.run(async () => { const all = await magic.refineMany(piece!.id, sent, buys); news = undefined; choose(piece!, all); });
    return [
      bench.guide("magicRefine", 144, 10), middle(problem ?? (now ? "Khóa dòng muốn giữ, rồi bấm Tẩy. Bấm Lưu để lấy kết quả mới." : "Đang xem thuộc tính..."), 50, problem ? "short" : ""),
      label("Th.Tính Gốc", 88, 82, 100), weaponPlace(piece, 14, 122), ...Array.from({ length: LINES }, (_, index) => line(index)).flat(), label("Thuộc tính mới", 88, 176, 100),
      at(tick(`Tự mua đá thiếu (${STONE_PRICE} vàng)`, buys, () => { buys = !buys; draw(); }), 10, 262, 205), at(make("p", stones > have ? "work-note short" : "work-note soft", `Đá Tẩy Luyện: ${have} · Cần: ${stones}`), 222, 264, 146),
      at(bench.action("Tẩy H.Loạt", "plain", ready(BATCH), () => bench.ask(`Tẩy ${BATCH} lần cùng lúc, cần ${stones * BATCH} Đá Tẩy Luyện. Chỉ VIP mới dùng được.`, "Tẩy", many)), 62, 286, 92),
      at(bench.action("Tẩy", "main", ready(1), roll), 164, 286, 60), at(bench.action("Lưu", "plain", news !== undefined, () => keep(piece!, 0, news!)), 234, 286, 60)];
  };
}
