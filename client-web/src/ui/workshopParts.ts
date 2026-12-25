/** Parts that the pages for changing gear share: the list of works at the left, places for things from the bag, and raising stars. */
import type { Owned } from "../game/items.ts";
import { bagOf, isLucky, MOST_STARS, STAR_STONE, starRate, type GuideName } from "../game/workshop.ts";
import { label, stepper, type Bench, type Page } from "./bench.ts";
import { make } from "./dom.ts";
import { at } from "./original.ts";

export const LINE = 370;
export type Draw = (piece: Owned | undefined) => readonly HTMLElement[];
export type GearPlace = (piece: Owned | undefined, left: number, top: number) => HTMLElement;

export const middle = (words: string, top: number, className = ""): HTMLElement => at(make("p", `work-center ${className}`, words), 6, top, LINE - 12);

/** The list of the original with the chosen work beside it, or below it on a phone. Works without a page only say so. */
export function worksPage(bench: Bench, narrow: boolean, works: readonly string[], pages: Readonly<Record<string, Draw>>, own: () => Owned | undefined): Page {
  let shown = works.find((name) => pages[name])!;
  const list = at(make("div", narrow ? "work-list wrap" : "work-list"), narrow ? 6 : 10, 8, narrow ? 352 : 80);
  const area = narrow ? at(make("div", "work-area"), -3, 150, LINE, 330) : at(make("div", "work-area"), 95, 5, LINE, 312);
  const draw = (): void => {
    list.replaceChildren(...works.map((name) => {
      const one = make("button", `work-line${pages[name] ? "" : " later"}`, name);
      Object.assign(one, { type: "button", ariaPressed: String(name === shown) });
      one.addEventListener("click", () => {
        if (!pages[name]) return bench.tell(`${name} chưa có trong bản mới.`);
        shown = name;
        bench.closeTip();
        draw();
      });
      return one;
    }));
    area.replaceChildren(...pages[shown]!(own()));
  };
  return { view: make("div", "work-page", list, area), draw };
}

export interface Tools {
  chosenOf(id: number, fits: (thing: Owned) => boolean): Owned | undefined;
  thingPlace(name: string, thing: Owned | undefined, left: number, top: number, fits: (one: Owned) => boolean, set: (id: number) => void): HTMLElement;
  /** Asks first when something bound would bind the piece. */
  binding(piece: Owned, others: readonly Owned[], words: string, act: () => void): void;
}
export function toolsOf(bench: Bench, draw: () => void): Tools {
  return {
    chosenOf(id, fits) { const thing = bench.owned(id); return thing && fits(thing) ? thing : undefined; },
    thingPlace: (name, thing, left, top, fits, set) =>
      bench.place(name, thing, left, top, (from) => bench.pick(name, bagOf(bench.session.things, fits), from, (one) => { set(one?.id ?? 0); draw(); }, thing !== undefined)),
    binding(piece, others, words, act) {
      if (!piece.bound && others.some(({ bound }) => bound)) bench.ask(words, "Tiếp tục", act);
      else act();
    },
  };
}

/** Which stone raises the stars of what, and by which call. Some stones always lock the thing. */
export interface StarWay {
  readonly stone: number; readonly name: string; readonly piece: string; readonly always: boolean; readonly warning: string;
  raise(id: number, stone: number, count: number, upTo?: number): Promise<{ readonly won: boolean; readonly stars: number }>;
}
export function starWork(bench: Bench, draw: () => void, guide: GuideName, gearPlace: GearPlace, way: StarWay = {
  stone: STAR_STONE, name: "Thăng Tinh Thạch", piece: "Trang bị", always: false, warning: "Dùng Thăng Tinh Thạch khóa thì trang bị thăng cấp sao xong cũng sẽ khóa!", raise: (id, stone, count, upTo) => bench.work.star(id, stone, count, upTo),
}): Draw {
  const { session } = bench;
  const { chosenOf, thingPlace, binding } = toolsOf(bench, draw);
  const pieces = stepper("Số nguyên liệu", 5, 1, 5, draw);
  const upTo = stepper("Sao thăng tối đa", 1, 1, MOST_STARS, draw);
  let stone = 0;
  const isFit = (one: Owned): boolean => one.template === way.stone;
  return (piece) => {
    const thing = chosenOf(stone, isFit) ?? bagOf(session.things, isFit)[0];
    const [stars, count] = [piece?.stars ?? 0, pieces.value()];
    const ready = piece !== undefined && thing !== undefined && stars < MOST_STARS && thing.count >= count;
    const rate = starRate(stars, count, isLucky(session.auras));
    const press = (target?: number) => (): void => binding(piece!, [way.always ? { ...thing!, bound: true } : thing!], way.warning, () => bench.run(async () => {
      const answer = await way.raise(piece!.id, thing!.id, count, target);
      bench.tell(answer.won ? `Thăng tinh thành công lên ${answer.stars} sao!` : `Thăng tinh thất bại! Hiện còn ${answer.stars} sao.`);
    }));
    const words = piece && stars >= MOST_STARS ? `${way.piece} đã đạt số sao cao nhất.` : thing && thing.count < count ? "Số lượng nguyên liệu không đủ!" : piece && stars >= 7 ? "Từ 8 sao trở lên, thất bại sẽ về 0 sao." : "";
    return [
      bench.guide(guide, 144, 10), middle(way.warning, 87, "warm"), middle(words, 106, "short"),
      label(way.piece, 23, 132, 94), gearPlace(piece, 53, 156), label(way.always ? way.name : "Bảo thạch", 240, 132, 114), thingPlace(way.name, thing, 280, 156, isFit, (id) => { stone = id; }),
      label("Số sao hiện tại", 20, 202, 96), at(make("p", "work-big", piece ? String(stars) : "-"), 122, 200, 30),
      label("Tỷ lệ thành công", 232, 202, 100), at(make("p", "work-big", piece && stars < MOST_STARS ? `${rate}%` : "-"), 336, 200, 34),
      label("Số n.liệu", 20, 230, 94), at(pieces.view, 25, 251), label("Sao thăng t.đa", 250, 230, 94), at(upTo.view, 255, 251),
      at(bench.action("Tự thăng", "plain", ready && upTo.value() > stars, press(upTo.value())), 140, 234, 88), at(bench.action("Thăng", "main", ready, press()), 151, 284, 66)];
  };
}
