/** Wings, with the list of the original: joining, new numbers, new locked numbers, holes, stars, and the works for feathers. */
import type { Bonus, Owned } from "../game/items.ts";
import { bagOf } from "../game/workshop.ts";
import { bestFixed, bestNumbers, BIND_PIECES, bindProblem, holePieces, JOIN, joinRate, mostHoles, mostJoined, rollPieces, rollProblem, WingCost, wingNumbers, wingsOf, WingStuff, WingWorkshop, type Rolled } from "../game/workshopWing.ts";
import { label, sample, type Bench, type Page } from "./bench.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { bonusWords } from "./itemView.ts";
import { at, tick } from "./original.ts";
import { featherWorks } from "./workshopFeather.ts";
import { middle, starWork, toolsOf, worksPage, type Draw } from "./workshopParts.ts";

const WORKS = ["Dung hợp cánh", "Tái thiết lập thuộc tính", "Đổi khóa", "Đục lỗ cánh", "Thăng tinh cánh", "Thăng cấp lông vũ", "Khảm nạm lông vũ", "Dung hợp Lông Vũ", "Thăng cấp cánh"];
const LOCKED = "Thuộc tính khóa";
const percents = (all: readonly Bonus[]): readonly HTMLElement[] => all.map(([prop, amount]) => make("span", "", `${bonusWords([prop, amount]).replace(/%$/, "")}%`));
const facts = (title: string, all: readonly Bonus[], fixed: readonly Bonus[], left: number, top: number): HTMLElement =>
  at(make("div", "work-note work-numbers", make("b", "", title), ...all.map((one) => make("span", "", bonusWords(one))), ...(fixed.length > 0 ? [make("b", "", LOCKED), ...percents(fixed)] : [])), left, top, 122);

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
  let rolled: { readonly what: "roll" | "bind"; readonly wing: number; readonly news: Rolled } | undefined;
  const draw = (): void => page.draw();
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const holes = holesOf(bench, wings, draw);
  const own = (): Owned | undefined => wingsOf(session.things, craft).find(({ id }) => id === wing);
  const choose = (id: number): void => { [wing, stuff, others, rolled] = [id, 0, [], undefined]; draw(); };
  const wingPlace = (piece: Owned | undefined, left: number, top: number, bagOnly = false): HTMLElement =>
    bench.place("Cánh", piece, left, top, (from) => bench.pick("Cánh", wingsOf(session.things, craft, bagOnly), from, (one) => choose(one?.id ?? 0), piece !== undefined));
  const isStuff = (template: number) => (one: Owned): boolean => one.template === template;
  const pile = (template: number): Owned | undefined => chosenOf(stuff, isStuff(template)) ?? [...bagOf(session.things, isStuff(template))].sort((one, two) => two.count - one.count)[0];
  /** What is needed beside what lies ready, as in the original. */
  const needs = (template: number, count: number, left: number, right: number, top: number): readonly HTMLElement[] => [
    label("Nguyên liệu cần", left - 30, top - 24, 94), bench.place("Nguyên liệu cần", count > 0 ? sample(false, template, 0, count) : undefined, left, top, count > 0 ? (from) => bench.show(sample(false, template), from) : undefined),
    label("Đặt nguyên liệu", right - 30, top - 24, 94), thingPlace("Nguyên liệu", pile(template), right, top, isStuff(template), (id) => { stuff = id; })];
  const enough = (template: number, count: number): boolean => count > 0 && (pile(template)?.count ?? 0) >= count;

  const drawJoin: Draw = (chosen) => {
    const main = chosen && wingsOf(session.things, craft, true).find(({ id }) => id === chosen.id);
    const parts = others.map((id) => wingsOf(session.things, craft, true).find((one) => one.id === id)).filter((one) => one !== undefined && one.id !== main?.id) as Owned[];
    const most = senior && main ? mostJoined(main.color) : JOIN;
    const rate = main ? joinRate(main, parts, senior) : "Đặt cánh chính trong túi vào ô.";
    const fits = (one: Owned): boolean => main !== undefined && one.id !== main.id && one.color === main.color && (!senior || one.template === main.template);
    const free = (): readonly Owned[] => wingsOf(session.things, craft, true).filter((one) => fits(one) && !parts.some(({ id }) => id === one.id));
    const places = Array.from({ length: most }, (_, index) => {
      const [left, top] = senior ? [25 + (index % 8) * 41, 168 + Math.floor(index / 8) * 40] : [[70, 256][Math.floor(index / 2)]!, 150 + (index % 2) * 42];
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
    return [
      bench.guide("wingJoin", 144, 10), middle(typeof rate === "number" ? `Tỉ lệ thành công: ${rate}%` : rate, 44, typeof rate === "number" ? "" : "short"), middle("Từ cánh tím trở lên, VIP được cộng thêm tỉ lệ.", 62, "soft"),
      label("Cánh chính", 137, 84, 94), wingPlace(main, 167, 106, true), label("Cánh phụ", senior ? 137 : 40, senior ? 146 : 126, 94), ...(senior ? [] : [label("Cánh phụ", 226, 126, 94)]), ...places,
      at(tick("Dung hợp cao cấp: đặt nhiều cánh cùng loại", senior, () => { [senior, others] = [!senior, []]; draw(); }), 25, 256, 330),
      at(bench.action("Tự đặt", "plain", main !== undefined && parts.length < most && free().length > 0, auto), 90, 284, 80), at(bench.action("Dung hợp", "main", typeof rate === "number", press), 190, 284, 84)];
  };
  /** New numbers are paid for first. Then the player keeps them or not. */
  const drawOffer = (what: "roll" | "bind"): Draw => (piece) => {
    const [guide, template, cost] = what === "roll" ? (["wingRoll", WingStuff.roll, WingCost.roll] as const) : (["wingBind", WingStuff.bind, WingCost.bind] as const);
    const count = !piece ? 0 : what === "roll" ? rollPieces(piece) : BIND_PIECES;
    const problem = !piece ? "Đặt cánh đã khóa vào ô." : what === "roll" ? rollProblem(piece) : bindProblem(piece);
    const now = what === "roll" && piece ? wingNumbers(piece) : [];
    const offer = rolled?.what === what && rolled.wing === piece?.id ? rolled.news : undefined;
    const best = piece && !problem ? (what === "roll" ? bestNumbers(piece, craft) : { all: [], fixed: bestFixed(piece, craft) }) : undefined;
    const answer = (yes: boolean) => (): void => bench.run(async () => {
      rolled = undefined;
      await wings.keep(what, yes);
      if (yes) bench.tell(what === "roll" ? "Tái thiết lập thuộc tính thành công" : "Đổi thuộc tính khóa thành công");
    });
    const press = (): void => bench.run(async () => { const thing = pile(template)!.id; rolled = { what, wing: piece!.id, news: what === "roll" ? await wings.roll(piece!, thing) : await wings.bind(piece!.id, thing) }; });
    const sides = piece ? [facts("Hiện tại", now, piece.fixed ?? [], 0, 84), ...(offer ? [facts("Kết quả", offer.all, offer.fixed, 246, 84)] : best ? [facts("Giá trị lớn nhất", best.all, best.fixed, 246, 84)] : [])] : [];
    return [
      bench.guide(guide, 144, 10), middle(offer ? "Có dùng kết quả mới không?" : problem ?? `Cần ${count} vật phẩm trong một ô túi · Bạc cần: ${number.format(cost)}`, 48, problem ? "short" : ""), ...sides, wingPlace(piece, 167, 100),
      ...(offer ? [at(bench.action("Áp dụng", "main", true, answer(true)), 85, 284, 90), at(bench.action("Không ứng dụng", "plain", true, answer(false)), 190, 284, 120)]
        : [...needs(template, count, 112, 222, 214), at(bench.action("Sửa", "main", !problem && enough(template, count), press), 155, 284, 60)])];
  };
  const drawHole: Draw = (piece) => {
    const all = piece && holes.of(piece);
    const drilled = all?.filter((one) => one >= 0).length ?? 0;
    const full = piece !== undefined && drilled >= mostHoles(piece);
    const count = all && !full ? holePieces(drilled) : 0;
    const words = !piece ? "Đặt cánh đã khóa vào ô." : !piece.bound ? "Cánh cần phải khóa" : !all ? "Đang xem số lỗ..." : full ? "Số lỗ của cánh phẩm chất này đã đạt giới hạn" : `Lỗ thứ ${drilled + 1}, dành cho ${drilled % 2 === 0 ? "nhân vật" : "pet"}. Cần ${count} Lông Vũ Kim Cương.`;
    const press = (): void => bench.run(async () => { await wings.dig(piece!.id, pile(WingStuff.hole)!.id); holes.forget(); bench.tell("Đục lỗ cánh thành công"); });
    return [
      bench.guide("wingHole", 144, 10), middle(words, 90, piece?.bound && !full ? "" : "short"), label("Cánh", 45, 137, 94), wingPlace(piece, 75, 161), ...needs(WingStuff.hole, count, 167, 263, 161),
      middle(all ? `Số lỗ hiện tại: ${drilled}/${mostHoles(piece!)}` : "", 210), middle(`Bạc cần: ${number.format(WingCost.hole)}`, 232, "soft"),
      at(bench.action("Đục lỗ", "main", piece?.bound === true && enough(WingStuff.hole, count), press), 151, 284, 66)];
  };
  const drawStar = starWork(bench, draw, "wingStar", wingPlace, {
    stone: WingStuff.star, name: "Lông Vũ Thăng Tinh", piece: "Cánh", always: true, warning: "Dùng Lông Vũ Thăng Tinh thì cánh sau khi thăng tinh cũng thành cánh khóa!", raise: (id, stone, count, upTo) => wings.star(id, stone, count, upTo),
  });
  const page: Page = worksPage(bench, narrow, WORKS, {
    "Dung hợp cánh": drawJoin, "Tái thiết lập thuộc tính": drawOffer("roll"), "Đổi khóa": drawOffer("bind"), "Đục lỗ cánh": drawHole, "Thăng tinh cánh": drawStar, ...featherWorks(bench, wings, holes, draw, wingPlace),
  }, own);
  return page;
}
