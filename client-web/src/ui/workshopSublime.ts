/** Sublimation of gear, for players and for pets, and the element it works against. */
import type { Owned } from "../game/items.ts";
import { bagOf, type GuideName } from "../game/workshop.ts";
import { ELEMENT_DUST, ELEMENT_GOLD, elementProblem, RefitWorkshop, SUBLIME_DUST, sublimeGift, sublimePrice, TOP_SUBLIME } from "../game/workshopRefit.ts";
import { choiceInput } from "./ask.ts";
import { label, type Bench } from "./bench.ts";
import { tipNames } from "./data.ts";
import { make } from "./dom.ts";
import { bonusWords } from "./itemView.ts";
import { at } from "./original.ts";
import { middle, toolsOf, type Draw, type GearPlace } from "./workshopParts.ts";

export function sublimeWorks(bench: Bench, draw: () => void, gearPlace: GearPlace, pet: boolean): { readonly raise: Draw; readonly turn: Draw } {
  const { craft, session } = bench;
  const refit = new RefitWorkshop(bench.work);
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const [up, turning]: readonly [GuideName, GuideName] = pet ? ["petSublime", "petElement"] : ["sublime", "sublimeElement"];
  const guide = (name: GuideName, height = 100): HTMLElement => bench.guide(name, 115, pet ? 70 : 75, 355, height);
  /** The page for pets stands a little lower in the original. */
  const drop = pet ? 15 : 0;
  let [dust, element] = [0, 0];
  let elements: Readonly<Record<string, string>> = {};
  tipNames().then((names) => { elements = names.elements; draw(); }).catch((error: unknown) => console.warn("The names of the elements could not be read.", error));
  /** The server takes all dust from one pile. */
  const pile = (template: number): Owned | undefined => { const fits = (one: Owned): boolean => one.template === template; return chosenOf(dust, fits) ?? [...bagOf(session.things, fits)].sort((one, two) => two.count - one.count)[0]; };
  const dustPlace = (title: string, template: number, thing: Owned | undefined, top: number): HTMLElement => thingPlace(title, thing, 323, top, (one) => one.template === template, (id) => { dust = id; });
  const gift = (title: string, piece: Owned, level: number, left: number): HTMLElement => {
    const { all, share, attacks } = sublimeGift(piece, level, craft, pet);
    return at(make("p", "work-gift", [title, ...(level > 0 ? [...all.map(bonusWords), `${attacks ? "Sát thương" : "Giảm sát thương"} hệ khắc chế ${share}%`] : ["Không"])].join("\n")), left, 222 + drop, 165);
  };

  const raise: Draw = (piece) => {
    const price = piece ? sublimePrice(piece, craft, pet) : "Hãy đặt trang bị vào ô.";
    const cost = typeof price === "object" ? price : undefined;
    const thing = pile(SUBLIME_DUST);
    const level = piece?.sublime?.level ?? 0;
    const press = (): void => bench.run(async () => {
      const after = await refit.sublime(piece!.id, thing!.id, pet);
      bench.tell(after > level ? `Thăng hoa thành công lên cấp ${after}!` : "Thăng hoa thất bại, tỉ lệ thành công lần sau sẽ cao hơn.");
    });
    const terms = pet ? "Điều kiện:\n1.Trang bị pet phải khóa\n2.Phẩm chất trang bị tím trở lên" : "Điều kiện:\n1.Trang bị phải khóa\n2.Cấp độ trang bị>=50\n3.Phẩm chất trang bị là trác việt cam";
    const shows = piece !== undefined && (cost !== undefined || level > 0);
    return [
      guide(up, pet ? 100 : 80), label(pet ? "Đặt tr.bị Pet" : "Đặt trang bị", 215, 160 + drop, 71), gearPlace(piece, 230, 182 + drop), label("Bụi Vô Hạn", 314, 160 + drop, 67), dustPlace("Bụi Vô Hạn", SUBLIME_DUST, thing, 182 + drop),
      ...(shows ? [gift(`Thuộc tính thêm (cấp ${level})`, piece, level, 135), ...(level < TOP_SUBLIME ? [at(make("i", "work-arrow"), 303, 246 + drop), gift("Thuộc tính sau thăng hoa", piece, level + 1, 330)] : [])] : [at(make("p", "work-gift yellow", terms), pet ? 207 : 191, pet ? 269 : 251, 208)]),
      middle(cost ? `Bụi Vô Hạn cần: ${cost.count}   Tỉ lệ thành công: ${cost.rate}%` : level >= TOP_SUBLIME ? "Đã đạt cấp cao nhất, không thể thăng hoa" : "", 305 + drop, "cyan"),
      bench.action("Thăng Hoa", typeof price === "string" ? price : (thing?.count ?? 0) >= price.count || `Cần ${price.count} Bụi Vô Hạn trong một ô túi.`, pet ? 262 : 270, 350, pet ? 71 : 50, press)];
  };
  const turn: Draw = (piece) => {
    const problem = piece ? elementProblem(piece, craft, pet) : "Hãy đặt trang bị vào ô.";
    const thing = pile(ELEMENT_DUST);
    const done = (): void => bench.tell(`Đã đổi hệ khắc chế thành ${elements[element] ?? ""}.`);
    const press = (): void => {
      if (thing) return bench.run(async () => { await refit.turn(piece!.id, thing.id, element, pet); done(); });
      bench.ask(`Không đủ Bụi Ma Pháp. Đổi nguyên tố sẽ mất ${ELEMENT_GOLD} vàng, xác nhận tiếp tục?`, "Đổi", () => bench.run(async () => { await refit.turnForGold(piece!.id, element, pet); done(); }));
    };
    const choice = choiceInput("Nguyên tố khắc chế", [["0", "Chọn"], ...Object.entries(elements).filter(([id, words]) => Number(id) >= 1 && Number(id) <= 6 && words)]);
    choice.className = "work-class";
    choice.value = String(element);
    choice.addEventListener("change", () => { element = Number(choice.value); draw(); });
    const down = pet ? 0 : 5;
    const ready = problem ?? (element === 0 ? "Hãy chọn nguyên tố khắc chế." : element !== piece?.sublime?.element || "Trang bị đã khắc chế nguyên tố này.");
    const share = piece && !problem ? sublimeGift(piece, piece.sublime?.level ?? 0, craft, pet) : undefined;
    return [
      guide(turning), label("Đổi trang bị", 215, 175 + down, 70), gearPlace(piece, 230, 197 + down), label("Bụi Ma Pháp", 314, 175 + down, 75), dustPlace("Bụi Ma Pháp", ELEMENT_DUST, thing, 197 + down),
      ...(problem ? [middle(pet ? "Đặt trang bị pet thăng hoa" : "Đặt trang bị cần thăng hoa", 270, "yellow")] : [
        label("Chọn Nguyên Tố khắc chế:", 180, 249), at(choice, 335, 244, 95, 27),
        middle(element && share ? `Hiệu quả dự đoán: ${share.attacks ? "Sát thương" : "Giảm sát thương"} ${elements[element] ?? ""} ${share.share}%` : `Đang khắc chế: ${elements[piece?.sublime?.element ?? 0] ?? "chưa chọn"}`, 276), middle("Bụi Ma Pháp cần: 1", 305, "cyan")]),
      bench.action("Đổi", ready, pet ? 273 : 270, 350, 50, press)];
  };
  return { raise, turn };
}
