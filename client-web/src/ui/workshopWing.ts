/** Wings, with the list of the original: joining, new numbers, new locked numbers, holes, stars, and the works for feathers. */
import { numberOf } from "../game/hero.ts";
import type { Bonus, Owned } from "../game/items.ts";
import { bagOf, inBag } from "../game/workshop.ts";
import { bestFixed, bestNumbers, BIND_PIECES, bindProblem, holePieces, JOIN, joinRate, mostHoles, mostJoined, rollPieces, rollProblem, WingCost, wingNumbers, wingsOf, WingStuff, WingWorkshop } from "../game/workshopWing.ts";
import { label, sample, type Bench, type Page } from "./bench.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { bonusWords } from "./itemView.ts";
import { at } from "./original.ts";
import { featherWorks } from "./workshopFeather.ts";
import { starWork, toolsOf, WING_SHAPE, WING_STARS, worksPage, type Draw } from "./workshopParts.ts";

const WORKS = ["Dung hợp cánh", "Tái thiết lập thuộc tính", "Đổi khóa", "Đục lỗ cánh", "Thăng tinh cánh", "Thăng cấp lông vũ", "Khảm nạm lông vũ", "Dung hợp Lông Vũ", "Thăng cấp cánh"];
const LOCKED = "Thuộc tính khóa";
const GUIDE = [10, 7, 377, 95] as const;
const percents = (all: readonly Bonus[]): readonly HTMLElement[] => all.map(([prop, amount]) => make("span", "", `${bonusWords([prop, amount]).replace(/%$/, "")}%`));
const facts = (title: string, all: readonly Bonus[], fixed: readonly Bonus[]): HTMLElement =>
  make("div", "work-numbers cyan", make("b", "", title), ...all.map((one) => make("span", "", bonusWords(one))), ...(fixed.length > 0 ? [make("b", "", LOCKED), ...percents(fixed)] : []));

/** Holes are read once for a wing and again after every change. */
export interface Holes { of(wing: Owned): readonly number[] | undefined; set(wing: Owned, all: readonly number[]): void; forget(): void }
function holesOf(bench: Bench, wings: WingWorkshop, draw: () => void): Holes {
  let known: { readonly wing: number; readonly all?: readonly number[] } = { wing: 0 };
  return {
    of(wing) {
      if (known.wing === wing.id) return known.all;
      known = { wing: wing.id };
      wings.holes(wing.id).then((all) => { if (known.wing === wing.id) { known = { wing: wing.id, all }; draw(); } }, (error: unknown) => { known = { wing: 0 }; bench.tell(wordsOf(error)); });
      return undefined;
    },
    set(wing, all) { known = { wing: wing.id, all }; },
    forget() { known = { wing: 0 }; },
  };
}

export function wingPage(bench: Bench, narrow: boolean): Page {
  const { craft, session } = bench;
  const wings = new WingWorkshop(bench.work);
  let [wing, stuff] = [0, 0];
  let senior = false;
  let others: readonly number[] = [];
  const draw = (): void => page.draw();
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const holes = holesOf(bench, wings, draw);
  const own = (): Owned | undefined => wingsOf(session.things, craft).find(({ id }) => id === wing);
  const choose = (id: number): void => { [wing, stuff, others] = [id, 0, []]; draw(); };
  const wingPlace = (piece: Owned | undefined, left: number, top: number): HTMLElement =>
    bench.place("Cánh", piece, left, top, (from) => bench.pick("Cánh", wingsOf(session.things, craft), from, (one) => choose(one?.id ?? 0), piece !== undefined));
  const isStuff = (template: number) => (one: Owned): boolean => one.template === template;
  const pile = (template: number): Owned | undefined => chosenOf(stuff, isStuff(template)) ?? [...bagOf(session.things, isStuff(template))].sort((one, two) => two.count - one.count)[0];
  /** What is needed beside what lies ready, as in the original. */
  const needs = (template: number, count: number, left: number, right: number, top: number): readonly HTMLElement[] => [
    label("Nguyên liệu cần", left - 14, top - 21, 60), bench.place("Nguyên liệu cần", count > 0 ? sample(false, template, 0, count) : undefined, left, top, count > 0 ? (from) => bench.show(sample(false, template), from) : undefined),
    label("Đặt nguyên liệu", right - 14, top - 21, 60), thingPlace("Nguyên liệu", pile(template), right, top, isStuff(template), (id) => { stuff = id; }), label(count > 0 ? `Cần ${count} vật phẩm` : "", right - 24, top + 42, 110)];
  const enough = (template: number, count: number): boolean => count > 0 && (pile(template)?.count ?? 0) >= count;

  const drawJoin: Draw = (chosen) => {
    const main = chosen;
    /** The other wings are used up, so they come from the bag only. */
    const spare = wingsOf(session.things, craft).filter(inBag);
    const parts = others.map((id) => spare.find((one) => one.id === id)).filter((one) => one !== undefined && one.id !== main?.id) as Owned[];
    const most = senior && main ? mostJoined(main.color) : JOIN;
    const rate = main ? joinRate(main, parts, senior, numberOf(session.self, "pmLevel")) : "Hãy đặt cánh chính vào ô.";
    const fits = (one: Owned): boolean => main !== undefined && one.id !== main.id && one.color === main.color && (!senior || one.template === main.template);
    const free = (): readonly Owned[] => spare.filter((one) => fits(one) && !parts.some(({ id }) => id === one.id));
    const places = Array.from({ length: most }, (_, index) => {
      const [left, top] = senior ? [28 + (index % 8) * 42, 180 + Math.floor(index / 8) * 38] : [index < 2 ? 84.5 : 260, index % 2 ? 175 : 135];
      const part = parts[index];
      return bench.place("Cánh phụ", part, left, top, main && ((from) => bench.pick("Cánh phụ", free(), from, (one) => { others = [...parts.filter((_one, place) => place !== index), ...(one ? [one] : [])].map(({ id }) => id); draw(); }, part !== undefined)));
    });
    const join = (): void => bench.run(async () => {
      const before = parts.map(({ id }) => id);
      const won = await wings.join(main!.id, before, senior);
      others = [];
      if (won) holes.forget();
      if (!won && before.every((id) => bench.owned(id))) throw new Error("Máy chủ không nhận. Cánh phụ phải nằm trong túi và không còn gắn lông vũ.");
      bench.tell(won ? "Dung hợp thành công" : "Dung hợp thất bại!");
    });
    const press = (): void => bench.ask(`${parts.length} cánh phụ sẽ mất dù thành công hay không.${!main!.bound && parts.some(({ bound }) => bound) ? " Bạn đã đặt vào cánh đã khóa, cánh mới sau khi dung hợp cũng sẽ khóa!" : ""}`, "Dung hợp", join);
    const auto = (): void => { others = [...parts, ...free()].slice(0, most).map(({ id }) => id); draw(); };
    /** What may come out: one better wing of every kind that lies ready. */
    const previews = main ? [...new Set([main, ...parts].map(({ template }) => template))].slice(0, 5).map((template) => sample(true, template, main.color + 1)) : [];
    const ready = typeof rate === "number" || rate;
    const toggle = bench.action(senior ? "Dung hợp thường" : "Dung hợp cao cấp", true, 325, senior ? 108 : 187, 62, () => { [senior, others] = [!senior, []]; draw(); }, "pay");
    const top = [bench.guide("wingJoin", ...GUIDE), label("Cánh chính", 167.5, 110, 60), wingPlace(main, 173.5, 135), toggle, ...places];
    if (senior) return [
      ...top, label("Cánh phụ", 28, 160, 60), label(typeof rate === "number" ? `Tỉ lệ thành công: ${rate}%` : "", 215, 143, 170, "cyan"),
      bench.action("Tự đặt", !main ? "Hãy đặt cánh chính vào ô." : free().length > 0 || "Trong túi không còn cánh phù hợp.", 110, 264, 70, auto), bench.action("Dung hợp", ready, 200, 264, 70, press)];
    return [
      ...top, label("Cánh phụ", 78, 110, 60), label("Cánh phụ", 257, 110, 60), label(typeof rate === "number" ? `Tỉ lệ: ${rate}%` : "", 137, 175, 108, "cyan middle"), bench.action("Dung hợp", ready, 168, 195, 51, press),
      ...Array.from({ length: 5 }, (_, index) => { const one = previews[index]; const left = 56 + index * 58; return [label(`Xem trước ${index + 1}`, left, 228, 40), bench.place("Xem trước", one, left + 3, 245, one && ((from) => bench.show(one, from)))]; }).flat()];
  };
  /** New numbers are paid for first. Then the player keeps them or not. */
  const drawOffer = (what: "roll" | "bind"): Draw => (piece) => {
    const isRoll = what === "roll";
    const [guide, template, cost] = isRoll ? (["wingRoll", WingStuff.roll, WingCost.roll] as const) : (["wingBind", WingStuff.bind, WingCost.bind] as const);
    const count = !piece ? 0 : isRoll ? rollPieces(piece) : BIND_PIECES;
    const problem = !piece ? "Hãy đặt cánh đã khóa vào ô." : isRoll ? rollProblem(piece) : bindProblem(piece);
    const now = isRoll && piece ? wingNumbers(piece) : [];
    const best = piece && !problem ? (isRoll ? bestNumbers(piece, craft) : { all: [], fixed: bestFixed(piece, craft) }) : undefined;
    const press = (): void => bench.run(async () => {
      const thing = pile(template)!.id;
      const news = isRoll ? await wings.roll(piece!, thing) : await wings.bind(piece!.id, thing);
      bench.offer(isRoll ? "Kết quả sửa đổi tái thiết lập thuộc tính cánh:" : "Kết quả sửa đổi thuộc tính khóa của cánh:", [facts("Hiện tại", now, piece!.fixed ?? []), facts("Mới", news.all, news.fixed)],
        (yes) => wings.keep(what, yes), isRoll ? "Tái thiết lập thuộc tính thành công" : "Đổi thuộc tính khóa thành công");
    });
    const side = isRoll ? 110 : 137;
    return [
      bench.guide(guide, ...GUIDE), ...(piece ? [at(facts("Hiện tại", now, piece.fixed ?? []), 12, side, 108)] : []), ...(best ? [at(facts("Giá trị lớn nhất", best.all, best.fixed), 278, side, 105)] : []),
      label("Đặt cánh", 168.5, 111, 60), wingPlace(piece, 181.5, 137), ...needs(template, count, 137, 226, 200), label(`Bạc cần: ${number.format(cost)}`, 10, 243, 115, "red"),
      bench.action("Sửa", problem ?? (enough(template, count) || `Cần ${count} vật phẩm trong một ô túi.`), 221, 265, 51, press)];
  };
  const drawHole: Draw = (piece) => {
    const all = piece && holes.of(piece);
    const drilled = all?.filter((one) => one >= 0).length ?? 0;
    const full = piece !== undefined && drilled >= mostHoles(piece);
    const count = all && !full ? holePieces(drilled) : 0;
    const missing = !piece ? "Hãy đặt cánh vào ô." : !piece.bound ? "Cánh cần phải khóa" : !all ? "Đang xem số lỗ..." : full ? "Số lỗ của cánh phẩm chất này đã đạt giới hạn" : enough(WingStuff.hole, count) || `Cần ${count} Lông Vũ Kim Cương trong một ô túi.`;
    const press = (): void => bench.run(async () => { await wings.dig(piece!.id, pile(WingStuff.hole)!.id); holes.forget(); bench.tell("Đục lỗ cánh thành công"); });
    return [
      bench.guide("wingHole", ...GUIDE), label("Đặt cánh", 76, 137, 60), wingPlace(piece, 89, 163), ...needs(WingStuff.hole, count, 181.5, 277, 163), label(all ? `Số lỗ hiện tại: ${drilled}/${mostHoles(piece!)}` : "", 66, 205, 130, "cyan"),
      label(`Bạc cần: ${number.format(WingCost.hole)}`, 19, 239, 120, "red"), bench.action("Đục lỗ", missing, 173, 238, 51, press)];
  };
  const drawStar = starWork(bench, draw, "wingStar", wingPlace, WING_STARS, {
    stone: WingStuff.star, name: "Lông Vũ Thăng Tinh", always: true, warning: "Dùng Lông Vũ Thăng Tinh thì cánh sau khi thăng tinh cũng thành cánh khóa!", words: ["Dừng thăng tinh cánh", "Thăng tinh lông vũ"], raise: (id, stone, count, upTo) => wings.star(id, stone, count, upTo),
  });
  const page: Page = worksPage(bench, narrow, WORKS, {
    "Dung hợp cánh": drawJoin, "Tái thiết lập thuộc tính": drawOffer("roll"), "Đổi khóa": drawOffer("bind"), "Đục lỗ cánh": drawHole, "Thăng tinh cánh": drawStar, ...featherWorks(bench, wings, holes, draw, wingPlace),
  }, own, WING_SHAPE);
  return page;
}
