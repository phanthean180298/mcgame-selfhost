/** Sublimation of gear, for players and for pets, and the element it works against. */
import type { Owned } from "../game/items.ts";
import { bagOf, type GuideName } from "../game/workshop.ts";
import { ELEMENT_DUST, ELEMENT_GOLD, elementProblem, RefitWorkshop, SUBLIME_DUST, sublimeGift, sublimePrice, TOP_SUBLIME } from "../game/workshopRefit.ts";
import { label, type Bench } from "./bench.ts";
import { tipNames } from "./data.ts";
import { make } from "./dom.ts";
import { bonusWords } from "./itemView.ts";
import { at, tick } from "./original.ts";
import { middle, toolsOf, type Draw, type GearPlace } from "./workshopParts.ts";

export function sublimeWorks(bench: Bench, draw: () => void, gearPlace: GearPlace, pet: boolean): { readonly raise: Draw; readonly turn: Draw } {
  const { craft, session } = bench;
  const refit = new RefitWorkshop(bench.work);
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const [name, up, turning]: readonly [string, GuideName, GuideName] = pet ? ["Trang bị pet", "petSublime", "petElement"] : ["Trang bị", "sublime", "sublimeElement"];
  let [dust, element] = [0, 0];
  let elements: Readonly<Record<string, string>> = {};
  tipNames().then((names) => { elements = names.elements; draw(); }).catch((error: unknown) => console.warn("The names of the elements could not be read.", error));
  /** The server takes all dust from one pile. */
  const pile = (template: number): Owned | undefined => { const fits = (one: Owned): boolean => one.template === template; return chosenOf(dust, fits) ?? [...bagOf(session.things, fits)].sort((one, two) => two.count - one.count)[0]; };
  const dustPlace = (title: string, template: number, thing: Owned | undefined, left: number, top: number): readonly HTMLElement[] =>
    [label(title, left - 40, top - 23, 114), thingPlace(title, thing, left, top, (one) => one.template === template, (id) => { dust = id; })];
  const against = (piece: Owned): string => (piece.sublime?.element ? elements[piece.sublime.element] : undefined) ?? "chưa chọn";
  const gift = (title: string, piece: Owned, level: number, left: number): HTMLElement => {
    const { all, share, attacks } = sublimeGift(piece, level, craft, pet);
    return at(make("div", "work-note work-numbers", make("b", "", title), ...(level > 0 ? [...all.map((one) => make("span", "", bonusWords(one))), make("span", "", `${attacks ? "Tăng sát thương lên" : "Giảm sát thương từ"} hệ khắc chế ${share}%`)] : [make("span", "", "Chưa thăng hoa")])), left, 172, 160);
  };

  const raise: Draw = (piece) => {
    const price = piece ? sublimePrice(piece, craft, pet) : "Đặt trang bị đủ điều kiện";
    const cost = typeof price === "object" ? price : undefined;
    const thing = pile(SUBLIME_DUST);
    const level = piece?.sublime?.level ?? 0;
    const words = typeof price === "string" ? price : (thing?.count ?? 0) < price.count ? `Không đủ Bụi Vô Hạn (cần ${price.count} trong một ô túi)` : `Cần ${price.count} Bụi Vô Hạn · Tỉ lệ thành công: ${price.rate}%`;
    const ready = cost !== undefined && (thing?.count ?? 0) >= cost.count;
    const press = (): void => bench.run(async () => {
      const after = await refit.sublime(piece!.id, thing!.id, pet);
      if (after > level) bench.tell(`Thăng hoa thành công lên cấp ${after}!`);
    });
    return [
      bench.guide(up, 144, 10), middle(words, 48, ready ? "" : "short"), middle("Thất bại sẽ tăng tỉ lệ thành công cho lần sau.", 66, "soft"),
      label(name, 90, 94, 94), gearPlace(piece, 120, 117), ...dustPlace("Bụi Vô Hạn", SUBLIME_DUST, thing, 213, 117),
      ...(piece && !(typeof price === "string" && level === 0) ? [gift(`Hiện tại: cấp ${level}`, piece, level, 14), ...(level < TOP_SUBLIME ? [gift(`Cấp ${level + 1}`, piece, level + 1, 196)] : [])] : []),
      at(bench.action("Thăng hoa", "main", ready, press), 143, 284, 84)];
  };
  const turn: Draw = (piece) => {
    const problem = piece ? elementProblem(piece, craft, pet) : "Đặt trang bị đã thăng hoa";
    const thing = pile(ELEMENT_DUST);
    const other = element > 0 && element !== piece?.sublime?.element;
    const done = (): void => bench.tell(`Đã đổi hệ khắc chế thành ${elements[element] ?? ""}.`);
    const press = (): void => {
      if (thing) return bench.run(async () => { await refit.turn(piece!.id, thing.id, element, pet); done(); });
      bench.ask(`Không đủ Bụi Ma Pháp. Đổi nguyên tố sẽ mất ${ELEMENT_GOLD} vàng, xác nhận tiếp tục?`, "Đổi", () => bench.run(async () => { await refit.turnForGold(piece!.id, element, pet); done(); }));
    };
    const choices = Object.entries(elements).filter(([id, words]) => Number(id) >= 1 && Number(id) <= 6 && words).map(([id, words]) => tick(words, element === Number(id), () => { element = Number(id); draw(); }));
    return [
      bench.guide(turning, 144, 10), middle(problem ?? `Đang khắc chế: ${against(piece!)}. Mỗi lần đổi cần 1 Bụi Ma Pháp.`, 60, problem ? "short" : ""),
      label(name, 90, 98, 94), gearPlace(piece, 120, 121), ...dustPlace("Bụi Ma Pháp", ELEMENT_DUST, thing, 213, 121),
      label("Nguyên tố muốn khắc chế", 100, 176, 170), at(make("div", "work-elements", ...choices), 50, 200, 280),
      at(bench.action(thing ? "Đổi" : `Đổi (${ELEMENT_GOLD} vàng)`, "main", !problem && other, press), 130, 284, 110)];
  };
  return { raise, turn };
}
