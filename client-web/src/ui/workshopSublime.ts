/** Sublimation of gear, for players and for pets, and the element it works against. */
import type { Owned } from "../game/items.ts";
import { bagOf, type GuideName } from "../game/workshop.ts";
import { ELEMENT_DUST, ELEMENT_GOLD, elementProblem, RefitWorkshop, SUBLIME_DUST, sublimeGift, sublimePrice, TOP_SUBLIME } from "../game/workshopRefit.ts";
import { choiceInput } from "./ask.ts";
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
  const [up, turning]: readonly [GuideName, GuideName] = pet ? ["petSublime", "petElement"] : ["sublime", "sublimeElement"];
  const guide = (name: GuideName, height = 100): HTMLElement => bench.guide(name, 115, pet ? 70 : 75, 355, height);
  /** The page for pets stands a little lower in the original. */
  const drop = pet ? 15 : 0;
  let [dust, element] = [0, 0];
  let buys = false;
  let elements: Readonly<Record<string, string>> = {};
  let colors: Readonly<Record<string, string>> = {};
  tipNames().then((names) => { [elements, colors] = [names.elements, names.elementColors]; draw(); }).catch((error: unknown) => console.warn("The names of the elements could not be read.", error));
  /** The server takes all dust from one pile. */
  const pile = (template: number): Owned | undefined => { const fits = (one: Owned): boolean => one.template === template; return chosenOf(dust, fits) ?? [...bagOf(session.things, fits)].sort((one, two) => two.count - one.count)[0]; };
  const dustPlace = (title: string, template: number, thing: Owned | undefined, top: number): HTMLElement => thingPlace(title, thing, 323, top, (one) => one.template === template, (id) => { dust = id; });
  const elementWords = (kind: number): HTMLElement => { const words = make("b", "", elements[kind] ?? ""); words.style.color = colors[kind] ?? ""; return words; };
  const harm = (kind: number, attacks: boolean, share: number): readonly (Node | string)[] => ["Sát thương:\n ", kind > 0 ? elementWords(kind) : "Nguyên Tố ngẫu nhiên", ` ${attacks ? "+" : "-"}${share.toFixed(2)}%`];
  const gift = (title: string, piece: Owned, level: number, left: number): HTMLElement => {
    const { all, share, attacks } = sublimeGift(piece, level, craft, pet);
    return at(make("p", "work-gift", `${title}\n`, ...(level > 0 ? [`${all.map(bonusWords).join("\n")}\n`, ...harm(piece.sublime?.element ?? 0, attacks, share)] : ["Không"])), left, 234 + drop, 150);
  };
  /** The tick of the original under the price. */
  const autoBuy = (words: string, on: boolean, top: number, press: () => void): HTMLButtonElement => { const one = at(tick(words, on, press), 110, top, 370, 18); one.classList.add("white", "work-auto"); return one; };

  const raise: Draw = (piece) => {
    const price = piece ? sublimePrice(piece, craft, pet) : pet ? "Đặt trang bị pet đủ điều kiện" : "Đặt trang bị đủ điều kiện";
    const cost = typeof price === "object" ? price : undefined;
    const thing = pile(SUBLIME_DUST);
    const level = piece?.sublime?.level ?? 0;
    const press = (): void => bench.run(async () => {
      const after = await refit.sublime(piece!.id, thing!.id, pet);
      bench.tell(after > level ? `Thăng hoa thành công lên cấp ${after}!` : "Thăng hoa thất bại, tỉ lệ thành công lần sau sẽ cao hơn.");
    });
    const terms = pet ? "Điều kiện：\n1.Trang bị pet phải khóa\n2.Phẩm chất trang bị tím trở lên" : "Điều kiện：\n1.Trang bị phải khóa\n2.Cấp độ trang bị>=50\n3.Phẩm chất trang bị là trác việt cam";
    const shows = piece !== undefined && (cost !== undefined || level > 0);
    const buy = autoBuy("Bụi Vô Hạn không đủ sẽ tự động mua", false, 320 + drop, () => undefined);
    [buy.disabled, buy.title] = [true, "Chưa có giá của Bụi Vô Hạn nên máy chủ chưa mua giúp được."];
    return [
      guide(up, pet ? 100 : 80), label(pet ? "Đặt tr.bị Pet" : "Đặt trang bị", 215, 160 + drop, 71), gearPlace(piece, 230, 182 + drop), label("Bụi Vô Hạn", 314, 160 + drop, 67), dustPlace("Bụi Vô Hạn", SUBLIME_DUST, thing, 182 + drop),
      ...(shows ? [gift("Thuộc tính thêm", piece, level, 145), ...(level < TOP_SUBLIME ? [at(make("i", "work-arrow"), 299, 262 + drop), gift("Thuộc tính sau thăng hoa", piece, level + 1, 345)] : [])] : [at(make("p", "work-gift yellow", terms), pet ? 207 : 191, pet ? 269 : 251, 208)]),
      ...(cost ? [middle(`Bụi Vô Hạn cần：${cost.count}   Tỉ lệ thành công：${cost.rate}%`, 300 + drop, "cyan"), buy] : level >= TOP_SUBLIME ? [middle("Đã đạt cấp cao nhất, không thể thăng hoa", 300 + drop, "white")] : []),
      bench.action("Thăng Hoa", typeof price === "string" ? price : (thing?.count ?? 0) >= price.count || "Không đủ Bụi Vô Hạn", pet ? 262 : 270, 350, pet ? 71 : 50, press)];
  };
  const turn: Draw = (piece) => {
    const problem = piece ? elementProblem(piece, craft, pet) : "Đặt trang bị đã thăng hoa";
    const thing = pile(ELEMENT_DUST);
    const done = (): void => bench.tell(`Đã đổi hệ khắc chế thành ${elements[element] ?? ""}.`);
    const press = (): void => {
      if (thing) return bench.run(async () => { await refit.turn(piece!.id, thing.id, element, pet); done(); });
      if (!buys) return bench.tell("Không đủ Bụi Ma Pháp");
      bench.ask(`Đổi nguyên tố sẽ mất ${ELEMENT_GOLD}vàng, xác nhận tiếp tục?`, "Đồng ý", () => bench.run(async () => { await refit.turnForGold(piece!.id, element, pet); done(); }));
    };
    const choice = choiceInput("Nguyên tố khắc chế", [["0", "Chọn Nguyên Tố"], ...Object.entries(elements).filter(([id, words]) => Number(id) >= 1 && Number(id) <= 6 && Number(id) !== piece?.sublime?.element && words)]);
    choice.className = "work-class";
    choice.value = String(element);
    choice.addEventListener("change", () => { element = Number(choice.value); draw(); });
    const down = pet ? 0 : 5;
    const ready = problem ?? (element === 0 ? "Chọn Nguyên Tố khắc chế" : element !== piece?.sublime?.element || "Chọn Nguyên Tố khắc chế");
    const share = piece && !problem ? sublimeGift(piece, piece.sublime?.level ?? 0, craft, pet) : undefined;
    return [
      guide(turning), label("Đổi trang bị", 215, 175 + down, 70), gearPlace(piece, 230, 197 + down), label("Bụi Ma Pháp", 314, 175 + down, 75), dustPlace("Bụi Ma Pháp", ELEMENT_DUST, thing, 197 + down),
      ...(problem ? [middle(pet ? "Đặt trang bị pet thăng hoa" : "Đặt trang bị cần thăng hoa", 270, "yellow")] : [
        label("Chọn Nguyên Tố khắc chế：", 165, 247), at(choice, 320, 244, 95, 22),
        at(make("p", "work-center work-gift", "Hiệu quả dự đoán：", ...(element && share ? harm(element, share.attacks, share.share) : [make("b", "yellow", "Chọn Nguyên Tố khắc chế")])), 110, 270, 370),
        middle("Bụi Ma Pháp cần： 1", 305, "cyan"), autoBuy("Bụi Ma Pháp không đủ sẽ tự mua", buys, 325, () => { buys = !buys; draw(); })]),
      bench.action("Đổi", ready, pet ? 273 : 270, 350, 50, press)];
  };
  return { raise, turn };
}
