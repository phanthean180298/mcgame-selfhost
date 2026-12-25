/** The pages of the other works on gear: next level, quality, signature, element, locked numbers and taking apart. */
import type { Bonus, Owned } from "../game/items.ts";
import { bagOf, levelOf, soulWords } from "../game/workshop.ts";
import { isPaid, partsOf, pilesAt, RefitWorkshop, smallPrice, wayLevels, wayNeeds, wayProblem, waySilver, wayWords, type Small, type Way } from "../game/workshopRefit.ts";
import { label, numbers, sample, type Bench } from "./bench.ts";
import { number, tipNames } from "./data.ts";
import { make } from "./dom.ts";
import { bonusWords } from "./itemView.ts";
import { at, tick } from "./original.ts";
import { middle, toolsOf, type Draw, type GearPlace } from "./workshopParts.ts";

const QUALITIES = ["Bình thường", "Cường hóa", "Tinh xảo", "Hoàn mỹ", "Trác việt"];
const COLORS = ["Trắng", "Lục", "Lam", "Tím", "Cam"];
const ROWS = [130, 168, 206];

type Offer = { readonly gear: number } & ({ readonly what: "quality"; readonly before: Owned; readonly after: Owned } | { readonly what: "element"; readonly element: number } | { readonly what: "bind"; readonly after: readonly Bonus[] });

export function refitWorks(bench: Bench, draw: () => void, gearPlace: GearPlace): Readonly<Record<string, Draw>> {
  const { craft, session } = bench;
  const refit = new RefitWorkshop(bench.work);
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  let material = 0;
  let wanted = 5;
  let offer: Offer | undefined;
  let elements: Readonly<Record<string, string>> = {};
  tipNames().then((names) => { elements = names.elements; draw(); }).catch((error: unknown) => console.warn("The names of the elements could not be read.", error));
  const elementWords = (id: number): string => (id > 0 ? elements[id] ?? `Nguyên tố ${id}` : "Chưa có");
  const answers = (keep: (yes: boolean) => Promise<void>, done: string): readonly HTMLElement[] => {
    const answer = (yes: boolean) => (): void => bench.run(async () => { offer = undefined; await keep(yes); if (yes) bench.tell(done); });
    return [at(bench.action("Áp dụng", "main", true, answer(true)), 85, 284, 90), at(bench.action("Không ứng dụng", "plain", true, answer(false)), 190, 284, 120)];
  };
  const about = (title: string, one: Owned, left: number): HTMLElement => at(make("div", "work-note work-numbers", make("b", "", title),
    make("span", "", `${COLORS[one.color] ?? ""} ${QUALITIES[one.prefix - 1] ?? ""} · ${one.stars} sao`), ...one.bonuses.map((bonus) => make("span", "", bonusWords(bonus))),
    make("span", "", `Nguyên tố: ${elementWords(one.element ?? 0)}`), ...(one.soul ? [make("span", "", `Linh hồn: ${soulWords(...one.soul)}`)] : []),
    ...(one.fixed ? [make("b", "", "Thuộc tính khóa"), ...one.fixed.map(([prop, amount]) => make("span", "", bonusWords([prop, amount])))] : [])), left, 74, 170);

  const drawWay = (way: Way): Draw => (piece) => {
    const guide = bench.guide(way === "level" ? "level" : "quality", 144, 10);
    if (piece && way === "quality" && offer?.what === "quality" && offer.gear === piece.id) return [
      guide, middle("Kết quả đổi chất lượng của trang bị:", 46), about("Hiện tại", offer.before, 6), about("Mới", offer.after, 194), ...answers((yes) => refit.keepQuality(yes), "Thay đổi chất lượng thành công!")];
    const problem = piece ? wayProblem(way, piece, craft) : "Đặt trang bị tím trở lên, đã khóa.";
    const levels = piece && !problem ? wayLevels(way, piece, craft) : [];
    const level = levels.includes(wanted) ? wanted : levels[0] ?? 0;
    const needs = piece && !problem ? wayNeeds(way, piece, craft) : [];
    const piles = pilesAt(needs, level, session.things);
    const next = piece && craft.refits[piece.template]?.[1];
    const press = (): void => bench.run(async () => {
      if (way === "level") { await refit.level(piece!.id, piles); bench.tell("Thăng cấp trang bị thành công!"); }
      else offer = { what: "quality", gear: piece!.id, ...await refit.quality(piece!.id, piles) };
    });
    const materials = ROWS.flatMap((top, index) => {
      const [template, count] = needs[index] ?? [0, 0];
      const need = count > 0 ? sample(false, template, level - 1, count) : undefined;
      return [bench.place("Nguyên liệu cần", need, 180, top, need && ((from) => bench.show(need, from))), bench.place("Nguyên liệu trong túi", piles[index], 292, top, piles[index] && ((from) => bench.show(piles[index]!, from)))];
    });
    return [
      guide, middle(problem ?? wayWords(way, piece!, level), 44, problem ? "short" : ""),
      at(make("div", "work-levels", ...levels.map((one) => tick(`Ng.liệu cấp ${one}`, one === level, () => { wanted = one; draw(); }))), 6, 68, 358),
      label("Trang bị", 22, 106, 94), gearPlace(piece, 52, 130), ...(way === "level" ? [label("Cấp sau", 22, 182, 94), bench.place("Cấp sau", next ? sample(true, next) : undefined, 52, 206, next ? (from) => bench.show(sample(true, next), from) : undefined)] : []),
      label("Ng.liệu cần", 150, 106, 94), label("Trong túi", 262, 106, 94), ...materials,
      middle(piece && !problem ? `Cần bạc: ${number.format(waySilver(way, piece, craft))}${isPaid(needs, piles) ? "" : ` · Thiếu nguyên liệu cấp ${level}`}` : "", 254, "soft"),
      at(bench.action(way === "level" ? "Thăng cấp" : "Đổi", "main", !problem && isPaid(needs, piles), press), 145, 284, 80)];
  };

  const drawSmall = (what: Small): Draw => (piece) => {
    const guide = bench.guide(what, 144, 10);
    const price = piece ? smallPrice(what, piece, craft) : "Đặt trang bị đã khóa vào ô.";
    const now = !piece ? [] : what === "name" ? [middle(`Chữ ký: ${piece.maker || "chưa có"}`, 76)] : what === "element" ? [middle(`Nguyên tố: ${elementWords(piece.element ?? 0)}`, 76)] : [numbers("Thuộc tính khóa", piece.fixed ?? [], 127, 72)];
    if (piece && offer?.gear === piece.id && offer.what === what) return offer.what === "element"
      ? [guide, middle("Kết quả đổi nguyên tố", 60), gearPlace(piece, 167, 100), middle(`${elementWords(piece.element ?? 0)} → ${elementWords(offer.element)}`, 160, "work-big"), ...answers((yes) => refit.keepElement(yes), "Đổi nguyên tố thành công.")]
      : [guide, middle("Kết quả đổi thuộc tính khóa của trang bị:", 60), gearPlace(piece, 167, 90), numbers("Hiện tại", piece.fixed ?? [], 50, 150), numbers("Mới", offer.what === "bind" ? offer.after : [], 204, 150), ...answers((yes) => refit.keepBind(yes), "Đổi thành công thuộc tính khóa.")];
    const cost = typeof price === "object" ? price : undefined;
    const fits = (one: Owned): boolean => cost !== undefined && one.template === cost.template && levelOf(one) >= cost.least;
    /** The lowest level that will do, and of that the locked pile. */
    const thing = chosenOf(material, fits) ?? [...bagOf(session.things, fits)].sort((one, two) => one.color - two.color || Number(two.bound) - Number(one.bound))[0];
    const need = cost && sample(false, cost.template, cost.least - 1);
    const press = (): void => bench.run(async () => {
      if (what === "name") { await refit.name(piece!.id, thing!.id); bench.tell("Đổi chữ ký thành công."); }
      else if (what === "element") offer = { what, gear: piece!.id, element: await refit.element(piece!.id, thing!.id) };
      else offer = { what, gear: piece!.id, after: await refit.bind(piece!.id, thing!.id) };
    });
    return [
      guide, middle(typeof price === "string" ? price : `Cần 1 nguyên liệu từ cấp ${price.least} trở lên.`, 46, typeof price === "string" ? "short" : ""), ...now,
      label("Trang bị", 22, 176, 94), gearPlace(piece, 52, 202), label("Ng.liệu cần", 137, 176, 94), bench.place("Nguyên liệu cần", need, 167, 202, need && ((from) => bench.show(need, from))),
      label("Đặt ng.liệu", 249, 176, 94), thingPlace("Nguyên liệu", thing, 279, 202, fits, (id) => { material = id; }), middle(`Cần bạc: ${cost ? number.format(cost.silver) : "-"}`, 249, "soft"),
      at(bench.action("Đổi", "main", cost !== undefined && thing !== undefined, press), 155, 284, 60)];
  };

  const drawApart: Draw = (piece) => {
    const parts = piece ? partsOf(piece, craft) : "Đặt trang bị muốn phân giải vào ô.";
    const gives = typeof parts === "object" ? parts.needs.map(([template, count]): Owned => ({ ...sample(false, template, parts.color, count), bound: true })) : [];
    const press = (): void => bench.askSecond("Xác nhận phân giải trang bị này? Trang bị, cấp sao và bảo thạch trên đó sẽ mất.", "Phân giải", (second) => bench.run(async () => {
      await refit.apart(piece!.id, second);
      if (bench.owned(piece!.id)) throw new Error("Phân giải trang bị thất bại.");
      bench.tell("Phân giải trang bị thành công.");
    }));
    return [
      bench.guide("apart", 144, 10), middle(typeof parts === "string" ? parts : "Trang bị, cấp sao và bảo thạch trên đó sẽ mất.", 60, typeof parts === "string" ? "short" : "warm"), middle("Nguyên liệu nhận lại đều khóa.", 80, "soft"),
      label("Trang bị", 22, 172, 94), gearPlace(piece, 52, 196), at(make("p", "work-arrow", "➜"), 155, 198, 36), label("Nhận được", 249, 132, 94),
      ...[156, 196, 236].map((top, index) => bench.place("Nhận được", gives[index], 279, top, gives[index] && ((from) => bench.show(gives[index]!, from)))),
      at(bench.action("Phân giải", "main", gives.length > 0, press), 145, 284, 80)];
  };
  return { "Thăng cấp": drawWay("level"), "Đổi chất lượng": drawWay("quality"), "Chữ ký": drawSmall("name"), "Đổi ng.tố": drawSmall("element"), "Đổi khóa": drawSmall("bind"), "Phân giải": drawApart };
}
