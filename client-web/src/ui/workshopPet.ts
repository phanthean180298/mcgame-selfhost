/** Changing the gear of pets, with the list of the original: stars, level, colour, bound numbers and new numbers. */
import type { Owned } from "../game/items.ts";
import { bagOf, type GuideName } from "../game/workshop.ts";
import { petGearOf, petPrice, PetWorkshop, type PetWork, type Price } from "../game/workshopPet.ts";
import { cyan, label, numbers, sample, type Bench, type Page } from "./bench.ts";
import { number } from "./data.ts";
import { bonusWords } from "./itemView.ts";
import { at } from "./original.ts";
import { PET_STARS, starWork, toolsOf, worksPage, type Draw, type GearPlace } from "./workshopParts.ts";
import { sublimeWorks } from "./workshopSublime.ts";

const WORKS = ["Thăng tinh", "Thăng cấp", "Đổi màu", "Đổi khóa", "Tái thiết lập thuộc tính", "Th.hoa TB Pet", "Đổi khắc chế"];

export function petPage(bench: Bench, narrow: boolean): Page {
  const { craft, session } = bench;
  const pets = new PetWorkshop(bench.work);
  let [gear, material] = [0, 0];
  const draw = (): void => page.draw();
  const guide = (name: GuideName): HTMLElement => bench.guide(name, 115, 70, 355, 100);
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const own = (): Owned | undefined => petGearOf(session.things, craft, true).find(({ id }) => id === gear);
  const placeFor = (worn: boolean): GearPlace => (piece, left, top) =>
    bench.place("Trang bị pet", piece, left, top, (from) => bench.pick("Trang bị pet", petGearOf(session.things, craft, worn), from, (one) => { [gear, material] = [one?.id ?? 0, 0]; draw(); }, piece !== undefined));
  const gearPlace = placeFor(false);
  const stars = starWork(bench, draw, "petStar", placeFor(true), PET_STARS);

  /** What all works but the stars need: the price, the material in its place, and whether the work can start. */
  function need(what: PetWork, chosen: Owned | undefined) {
    const piece = chosen && petGearOf(session.things, craft, false).includes(chosen) ? chosen : undefined;
    const price = piece && petPrice(what, piece, craft);
    const cost: Price | undefined = typeof price === "object" ? price : undefined;
    const isFit = (one: Owned): boolean => one.template === cost?.item;
    const thing = chosenOf(material, isFit) ?? [...bagOf(session.things, isFit)].sort((one, two) => two.count - one.count)[0];
    const problem = chosen && !piece ? "Hãy tháo trang bị khỏi pet trước." : typeof price === "string" ? price : !piece ? "Hãy đặt trang bị pet đã khóa vào ô." : !thing || thing.count < cost!.count ? `Cần ${cost!.count} nguyên liệu trong một ô túi.` : "";
    /** The place of what is needed, and the place where it is put. */
    const places = (needLeft: number, putLeft: number, top: number): readonly HTMLElement[] => [
      bench.place("Vật phẩm cần", cost && sample(false, cost.item, 0, cost.count), needLeft, top, cost && ((from) => bench.show(sample(false, cost.item), from))), thingPlace("Vật phẩm", thing, putLeft, top, isFit, (id) => { material = id; })];
    return { piece, cost, thing, problem, places, silver: cost ? number.format(cost.silver) : "", count: cost ? `Cần ${cost.count} vật phẩm` : "" };
  }

  const drawLevel: Draw = (chosen) => {
    const { piece, cost, thing, problem, places, silver, count } = need("level", chosen);
    const after = piece && cost && { ...piece, id: 0, template: craft.pet[piece.template]![1], bonuses: [], fixed: [] };
    return [
      guide("petLevel"), cyan("(Đã khóa)", 145, 179, 100), label("Trang bị gốc", 159, 197, 75), gearPlace(chosen, 179, 217), label("T.bị đã thăng", 158, 261, 77), bench.place("Trang bị đã thăng", after, 179, 284, after && ((from) => bench.show(after, from))),
      label("Vật phẩm cần", 254, 228, 81), label("Đặt vật phẩm", 351, 228, 90), ...places(277, 376, 251), label(count, 338, 290, 131), cyan("Cần bạc: ", 139, 320), label(silver, 194, 320),
      bench.action("Thăng", problem || true, 263, 354, 80, () => bench.run(async () => { await pets.level(piece!.id, thing!.id); bench.tell("Thăng cấp thành công!"); }))];
  };
  const drawColor: Draw = (chosen) => {
    const { piece, cost, thing, problem, places, silver, count } = need("color", chosen);
    return [
      guide("petColor"), label("Trang bị sửa", 164, 213, 75), gearPlace(chosen, 183, 243), label("Vật phẩm cần", 261, 213, 66), label("Đặt vật phẩm", 356, 213, 91), ...places(281, 378, 243),
      cyan("(Đã khóa)", 146, 283, 100), label(count, 337, 283, 131), cyan("Cần bạc: ", 173, 314), label(silver, 228, 314), label("X.suất thành công", 309, 309, 104), label(cost ? `${cost.rate}%` : "", 418, 309, 40, "middle"),
      bench.action("Đổi", problem || true, 270, 354, 60, () => bench.run(async () => { bench.tell(await pets.color(piece!.id, thing!.id) ? "Đổi màu thành công" : "Đổi màu thất bại"); }))];
  };
  const drawRoll = (what: "bind" | "reroll"): Draw => (chosen) => {
    const { piece, thing, problem, places, silver, count } = need(what, chosen);
    const isBind = what === "bind";
    const press = (): void => bench.run(async () => {
      const news = await pets.roll(what, piece!.id, thing!.id);
      bench.offer(isBind ? "Kết quả đổi thuộc tính khóa của trang bị pet:" : "Kết quả đổi thuộc tính trang bị pet:", [numbers("Hiện tại", news.before), numbers("Mới", news.after)], (yes) => pets.keep(what, yes), "Đã áp dụng thuộc tính mới.");
    });
    if (isBind) return [
      guide("petBind"), label("Trang bị sửa", 164, 213, 75), gearPlace(chosen, 183, 243), label("Vật phẩm cần", 253, 213, 81), label("Đặt vật phẩm", 356, 213, 91), ...places(281, 378, 243), cyan("(Đã khóa)", 146, 283, 100), label(count, 337, 283, 131),
      cyan("Cần bạc: ", 146, 304), label(silver, 201, 304), label((piece?.fixed ?? []).map(bonusWords).join("\n"), 266, 320, 200), bench.action("Đổi", problem || true, 270, 356, 60, press)];
    return [
      guide("petReset"), label("Trang bị sửa", 257, 179, 75), cyan("(Đã khóa)", 335, 179, 100), gearPlace(chosen, 271, 205), label("Vật phẩm cần", 227, 247, 66), label("Đặt vật phẩm", 296, 247, 78), ...places(237, 306, 268), label(count, 256, 304, 131),
      ...(piece ? [at(numbers("Hiện tại", piece.bonuses), 118, 205, 109)] : []), cyan("Cần bạc: ", 146, 324), label(silver, 201, 324), bench.action("Đổi", problem || true, 270, 348, 60, press)];
  };
  const sublime = sublimeWorks(bench, draw, gearPlace, true);
  const page: Page = worksPage(bench, narrow, WORKS, { "Thăng tinh": stars, "Thăng cấp": drawLevel, "Đổi màu": drawColor, "Đổi khóa": drawRoll("bind"), "Tái thiết lập thuộc tính": drawRoll("reroll"), "Th.hoa TB Pet": sublime.raise, "Đổi khắc chế": sublime.turn }, own);
  return page;
}
