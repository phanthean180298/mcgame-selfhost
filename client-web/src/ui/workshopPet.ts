/** Changing the gear of pets, with the list of the original: stars, level, colour, bound numbers and new numbers. */
import type { Bonus, Owned } from "../game/items.ts";
import { bagOf } from "../game/workshop.ts";
import { petGearOf, petPrice, PetWorkshop, type PetWork, type Price, type Reroll } from "../game/workshopPet.ts";
import { label, sample, type Bench, type Page } from "./bench.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { bonusWords } from "./itemView.ts";
import { at } from "./original.ts";
import { middle, starWork, toolsOf, worksPage, type Draw, type GearPlace } from "./workshopParts.ts";

const WORKS = ["Thăng tinh", "Thăng cấp", "Đổi màu", "Đổi khóa", "Tái thiết lập thuộc tính", "Th.hoa TB Pet", "Đổi khắc chế"];
const COLORS = ["trắng", "lục", "lam", "tím", "cam"];
const numbers = (title: string, all: readonly Bonus[], left: number, top: number): HTMLElement =>
  at(make("div", "work-note work-numbers", make("b", "", title), ...all.filter(([, amount]) => amount > 0).map((one) => make("span", "", bonusWords(one)))), left, top, 116);

export function petPage(bench: Bench, narrow: boolean): Page {
  const { craft, session } = bench;
  const pets = new PetWorkshop(bench.work);
  let [gear, material] = [0, 0];
  let rolled: { readonly what: "bind" | "reroll"; readonly gear: number; readonly news: Reroll } | undefined;
  const draw = (): void => page.draw();
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const own = (): Owned | undefined => petGearOf(session.things, craft, true).find(({ id }) => id === gear);
  const placeFor = (worn: boolean): GearPlace => (piece, left, top) =>
    bench.place("Trang bị pet", piece, left, top, (from) => bench.pick("Trang bị pet", petGearOf(session.things, craft, worn), from, (one) => { [gear, material, rolled] = [one?.id ?? 0, 0, undefined]; draw(); }, piece !== undefined));
  const gearPlace = placeFor(false);
  const stars = starWork(bench, draw, "petStar", placeFor(true));

  /** What all works but the stars need: the price, the material in its place, and whether the work can start. */
  function need(what: PetWork, chosen: Owned | undefined) {
    const piece = chosen && petGearOf(session.things, craft, false).includes(chosen) ? chosen : undefined;
    const price = piece && petPrice(what, piece, craft);
    const cost: Price | undefined = typeof price === "object" ? price : undefined;
    const isFit = (one: Owned): boolean => one.template === cost?.item;
    const thing = chosenOf(material, isFit) ?? [...bagOf(session.things, isFit)].sort((one, two) => two.count - one.count)[0];
    const problem = chosen && !piece ? "Hãy tháo trang bị khỏi pet trước." : typeof price === "string" ? price : !piece ? "Đặt trang bị pet đã khóa vào ô." : !thing || thing.count < cost!.count ? `Cần ${cost!.count} nguyên liệu trong một ô túi.` : "";
    const places = (needLeft: number, putLeft: number, top: number): readonly HTMLElement[] => [
      label("Vật phẩm cần", needLeft - 30, top - 23, 94), bench.place("Vật phẩm cần", cost && sample(false, cost.item, 0, cost.count), needLeft, top, cost && ((from) => bench.show(sample(false, cost.item), from))),
      label("Đặt vật phẩm", putLeft - 30, top - 23, 94), thingPlace("Vật phẩm", thing, putLeft, top, isFit, (id) => { material = id; })];
    return { piece, cost, thing, problem, places, silver: `Cần bạc: ${cost ? number.format(cost.silver) : "-"}` };
  }

  const drawLevel: Draw = (chosen) => {
    const { piece, cost, thing, problem, places, silver } = need("level", chosen);
    const after = piece && cost && { ...piece, id: 0, template: craft.pet[piece.template]![1], bonuses: [], fixed: [] };
    return [
      bench.guide("petLevel", 144, 10), middle(problem, 70, "short"), label("Trang bị gốc", 39, 119, 94), gearPlace(chosen, 69, 142),
      label("T.bị đã thăng", 39, 186, 94), bench.place("Trang bị đã thăng", after, 69, 209, after && ((from) => bench.show(after, from))), ...places(167, 266, 177),
      middle(silver, 254, "soft"),
      at(bench.action("Thăng", "main", cost !== undefined && !problem, () => bench.run(async () => { await pets.level(piece!.id, thing!.id); bench.tell("Thăng cấp thành công!"); })), 153, 284, 66)];
  };
  const drawColor: Draw = (chosen) => {
    const { piece, cost, thing, problem, places, silver } = need("color", chosen);
    return [
      bench.guide("petColor", 144, 10), middle(problem || `Từ màu ${COLORS[piece!.color]} lên màu ${COLORS[piece!.color + 1]}. Thất bại chỉ mất nguyên liệu và bạc.`, 92, problem ? "short" : ""),
      label("Trang bị gốc", 43, 152, 94), gearPlace(chosen, 73, 175), ...places(171, 268, 175), middle(silver, 226, "soft"), middle(`Tỷ lệ thành công: ${cost ? `${cost.rate}%` : "-"}`, 246),
      at(bench.action("Đổi", "main", cost !== undefined && !problem, () => bench.run(async () => { bench.tell(await pets.color(piece!.id, thing!.id) ? "Đổi màu thành công" : "Đổi màu thất bại"); })), 155, 284, 60)];
  };
  const drawRoll = (what: "bind" | "reroll"): Draw => (chosen) => {
    const { piece, cost, thing, problem, places, silver } = need(what, chosen);
    const guide = what === "bind" ? [bench.guide("petBind", 144, 10)] : [];
    const news = rolled?.what === what && rolled.gear === piece?.id ? rolled.news : undefined;
    if (news) {
      const answer = (yes: boolean) => (): void => bench.run(async () => {
        rolled = undefined;
        await pets.keep(what, yes);
        if (yes) bench.tell("Đã áp dụng thuộc tính mới.");
      });
      return [
        ...guide, middle(what === "bind" ? "Kết quả đổi thuộc tính khóa của trang bị pet:" : "Kết quả đổi thuộc tính trang bị pet:", 70), gearPlace(chosen, 167, 100),
        numbers("Hiện tại", news.before, 60, 150), numbers("Mới", news.after, 210, 150),
        at(bench.action("Áp dụng", "main", true, answer(true)), 85, 264, 90), at(bench.action("Không ứng dụng", "plain", true, answer(false)), 190, 264, 120)];
    }
    const now = piece ? (what === "bind" ? piece.fixed ?? [] : piece.bonuses) : [];
    const words = problem || (what === "bind" ? "Chỉ đổi thuộc tính khóa, các thuộc tính khác giữ nguyên." : "Đổi ngẫu nhiên thuộc tính, giữ nguyên màu và cấp.");
    return [
      ...guide, middle(words, 50, problem ? "short" : ""), ...(now.length > 0 ? [numbers(what === "bind" ? "Thuộc tính khóa" : "Hiện tại", now, 130, 74)] : []),
      label("Trang bị gốc", 43, 152, 94), gearPlace(chosen, 73, 175), ...places(171, 268, 175), middle(silver, 236, "soft"),
      at(bench.action("Đổi", "main", cost !== undefined && !problem, () => bench.run(async () => { rolled = { what, gear: piece!.id, news: await pets.roll(what, piece!.id, thing!.id) }; })), 155, 284, 60)];
  };
  const page: Page = worksPage(bench, narrow, WORKS, { "Thăng tinh": stars, "Thăng cấp": drawLevel, "Đổi màu": drawColor, "Đổi khóa": drawRoll("bind"), "Tái thiết lập thuộc tính": drawRoll("reroll") }, own);
  return page;
}
