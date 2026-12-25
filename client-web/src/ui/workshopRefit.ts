/** The pages of the other works on gear: next level, quality, signature, element, locked numbers and taking apart. */
import type { Owned } from "../game/items.ts";
import { bagOf, levelOf, soulWords, type GuideName } from "../game/workshop.ts";
import { isPaid, partsOf, pilesAt, RefitWorkshop, smallPrice, wayLevels, wayNeeds, wayProblem, waySilver, wayWords, type Small, type Way } from "../game/workshopRefit.ts";
import { cyan, label, numbers, sample, type Bench } from "./bench.ts";
import { number, tipNames } from "./data.ts";
import { make } from "./dom.ts";
import { bonusWords } from "./itemView.ts";
import { tick } from "./original.ts";
import { middle, toolsOf, type Draw, type GearPlace } from "./workshopParts.ts";

const QUALITIES = ["Bình thường", "Cường hóa", "Tinh xảo", "Hoàn mỹ", "Trác việt"];
const COLORS = ["Trắng", "Lục", "Lam", "Tím", "Cam"];

export function refitWorks(bench: Bench, draw: () => void, gearPlace: GearPlace): Readonly<Record<string, Draw>> {
  const { craft, session } = bench;
  const refit = new RefitWorkshop(bench.work);
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const guide = (name: GuideName): HTMLElement => bench.guide(name, 115, 75, 355, 100);
  let material = 0;
  let wanted = 5;
  let elements: Readonly<Record<string, string>> = {};
  tipNames().then((names) => { elements = names.elements; draw(); }).catch((error: unknown) => console.warn("The names of the elements could not be read.", error));
  const elementWords = (id: number): string => (id > 0 ? elements[id] ?? `Nguyên tố ${id}` : "Chưa có");
  const about = (title: string, one: Owned): HTMLElement => make("div", "work-numbers", make("b", "", title),
    make("span", "", `${COLORS[one.color] ?? ""} ${QUALITIES[one.prefix - 1] ?? ""} · ${one.stars} sao`), ...one.bonuses.map((bonus) => make("span", "", bonusWords(bonus))),
    make("span", "", `Nguyên tố: ${elementWords(one.element ?? 0)}`), ...(one.soul ? [make("span", "", `Linh hồn: ${soulWords(...one.soul)}`)] : []),
    ...(one.fixed ? [make("b", "", "Thuộc tính khóa"), ...one.fixed.map(([prop, amount]) => make("span", "", bonusWords([prop, amount])))] : []));

  const drawWay = (way: Way): Draw => (piece) => {
    const isLevel = way === "level";
    const problem = piece ? wayProblem(way, piece, craft) : "Hãy đặt trang bị vào ô.";
    const levels = piece && !problem ? wayLevels(way, piece, craft) : [];
    const level = levels.includes(wanted) ? wanted : levels[0] ?? 0;
    const needs = piece && !problem ? wayNeeds(way, piece, craft) : [];
    const piles = pilesAt(needs, level, session.things);
    const next = piece && craft.refits[piece.template]?.[1];
    const press = (): void => bench.run(async () => {
      if (isLevel) { await refit.level(piece!.id, piles); return bench.tell("Thăng cấp trang bị thành công!"); }
      const { before, after } = await refit.quality(piece!.id, piles);
      bench.offer("Kết quả đổi chất lượng của trang bị:", [about("Hiện tại", before), about("Mới", after)], (yes) => refit.keepQuality(yes), "Thay đổi chất lượng thành công!");
    });
    /** The level of the materials decides what the gear becomes. */
    const chooseLevel = (from: HTMLElement): void => bench.tip(make("section", "picks", make("h3", "", "Dùng nguyên liệu cấp mấy?"),
      ...levels.map((one) => tick(`Cấp ${one}: ${wayWords(way, piece!, one)}`, one === level, () => { wanted = one; bench.closeTip(); draw(); }))), from);
    const first = isLevel ? 218 : 220;
    const materials = [0, 1, 2].flatMap((index) => {
      const [template, count] = needs[index] ?? [0, 0];
      const need = count > 0 ? sample(false, template, level - 1, count) : undefined;
      const top = first + index * 35;
      return [bench.place("Nguyên liệu cần", need, 277, top, need && ((from) => bench.show(need, from))), bench.place("Đặt nguyên liệu", piles[index], 389, top, need && chooseLevel)];
    });
    const silver = piece && !problem ? number.format(waySilver(way, piece, craft)) : "";
    return [
      guide(way), cyan("(Trang bị tím trở lên đã khóa)", 122, 181, 165), cyan(isLevel ? "(Phải trên cấp 4)" : "(Phải từ cấp 5 trở lên)", 361, 181, 118),
      ...(isLevel ? [label("Trang bị gốc", 139, 199, 76), gearPlace(piece, 162, 219), label("Thành phẩm", 139, 262, 76), bench.place("Thành phẩm", next ? sample(true, next) : undefined, 161, 289, next ? (from) => bench.show(sample(true, next), from) : undefined)]
        : [label("Trang bị đổi", 139, 233, 76), gearPlace(piece, 162, 255)]),
      label("Ng.liệu cần", isLevel ? 265 : 258, 199, 76), label("Đặt ng.liệu", 372, 199, 76), ...materials, cyan("Cần bạc: ", isLevel ? 235 : 212, isLevel ? 323 : 327), label(silver, isLevel ? 290 : 267, isLevel ? 323 : 327),
      bench.action(isLevel ? "Thăng" : "Đổi", problem ?? (isPaid(needs, piles) || `Thiếu nguyên liệu cấp ${level}.`), 269, 351, 50, press)];
  };

  const drawSmall = (what: Small): Draw => (piece) => {
    const price = piece ? smallPrice(what, piece, craft) : "Hãy đặt trang bị vào ô.";
    const cost = typeof price === "object" ? price : undefined;
    const fits = (one: Owned): boolean => cost !== undefined && one.template === cost.template && levelOf(one) >= cost.least;
    /** The lowest level that will do, and of that the locked pile. */
    const thing = chosenOf(material, fits) ?? [...bagOf(session.things, fits)].sort((one, two) => one.color - two.color || Number(two.bound) - Number(one.bound))[0];
    const need = cost && sample(false, cost.template, cost.least - 1);
    const press = (): void => bench.run(async () => {
      if (what === "name") { await refit.name(piece!.id, thing!.id); return bench.tell("Đổi chữ ký thành công."); }
      if (what === "element") {
        const after = await refit.element(piece!.id, thing!.id);
        return bench.offer("Kết quả đổi nguyên tố:", [make("p", "", `${elementWords(piece!.element ?? 0)} → ${elementWords(after)}`)], (yes) => refit.keepElement(yes), "Đổi nguyên tố thành công.");
      }
      const after = await refit.bind(piece!.id, thing!.id);
      bench.offer("Kết quả đổi thuộc tính khóa của trang bị:", [numbers("Hiện tại", piece!.fixed ?? []), numbers("Mới", after)], (yes) => refit.keepBind(yes), "Đổi thành công thuộc tính khóa.");
    });
    const now = !cost || !piece ? "" : what === "name" ? piece.maker || "Chưa có chữ ký" : what === "element" ? `Nguyên tố: ${elementWords(piece.element ?? 0)}` : (piece.fixed ?? []).map(bonusWords).join(" · ");
    return [
      guide(what), cyan(what === "name" ? "(Trang bị tím trở lên đã khóa)" : "(Phải là trang bị đã khóa)", 122, 208, 165), cyan(what === "name" ? "(Phải trên cấp 4)" : "(Phải từ cấp 5 trở lên)", what === "name" ? 361 : 365, 208, 114),
      label("Trang bị gốc", 139, 238, 76), gearPlace(piece, 162, 267), label("Ng.liệu cần", 261, 238, 76), bench.place("Nguyên liệu cần", need, 277, 267, need && ((from) => bench.show(need, from))),
      label("Đặt ng.liệu", 376, 238, 76), thingPlace("Nguyên liệu", thing, 389, 267, fits, (id) => { material = id; }), middle(now, 320),
      bench.action("Đổi", typeof price === "string" ? price : thing !== undefined || `Cần 1 nguyên liệu từ cấp ${price.least} trở lên.`, 269, 351, 50, press)];
  };

  const drawApart: Draw = (piece) => {
    const parts = piece ? partsOf(piece, craft) : "Hãy đặt trang bị vào ô.";
    const gives = typeof parts === "object" ? parts.needs.map(([template, count]): Owned => ({ ...sample(false, template, parts.color, count), bound: true })) : [];
    const press = (): void => bench.askSecond("Xác nhận phân giải trang bị này? Trang bị, cấp sao và bảo thạch trên đó sẽ mất.", "Phân giải", (second) => bench.run(async () => {
      await refit.apart(piece!.id, second);
      if (bench.owned(piece!.id)) throw new Error("Phân giải trang bị thất bại.");
      bench.tell("Phân giải trang bị thành công.");
    }));
    return [
      guide("apart"), label("Trang bị", 139, 228, 76), gearPlace(piece, 160, 261), label("Ng.liệu nhận", 365, 195, 76),
      ...[221, 261, 300].map((top, index) => bench.place("Nguyên liệu nhận", gives[index], 389, top, gives[index] && ((from) => bench.show(gives[index]!, from)))),
      bench.action("Giải", typeof parts === "string" ? parts : gives.length > 0 || "Trang bị này không phân giải được.", 269, 351, 50, press)];
  };
  return { "Thăng cấp": drawWay("level"), "Đổi chất lượng": drawWay("quality"), "Chữ ký": drawSmall("name"), "Đổi ng.tố": drawSmall("element"), "Đổi khóa": drawSmall("bind"), "Phân giải": drawApart };
}
