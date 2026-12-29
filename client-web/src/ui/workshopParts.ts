/** Parts that the pages for changing gear share: the list of works at the left, places for things from the bag, and raising stars. */
import type { Owned } from "../game/items.ts";
import { bagOf, isLucky, MOST_STARS, STAR_STONE, starRate, type GuideName } from "../game/workshop.ts";
import { label, stepper, type Bench, type Page } from "./bench.ts";
import { make } from "./dom.ts";
import { at } from "./original.ts";

export type Draw = (piece: Owned | undefined) => readonly HTMLElement[];
export type GearPlace = (piece: Owned | undefined, left: number, top: number) => HTMLElement;

/** Where the original draws. The numbers in the pages count from the corner of its window, or for wings from the corner of the page. */
export interface Shape {
  readonly list: readonly [left: number, top: number];
  readonly area: readonly [left: number, top: number, width: number, height: number];
  readonly shift: readonly [left: number, top: number];
  readonly narrowTop: number; readonly className: string;
}
export const BODY = { left: 15, top: 60, width: 470, height: 325 } as const;
export const GEAR_SHAPE: Shape = { list: [10, 8], area: [95, 5, 370, 312], shift: [-110, -65], narrowTop: 150, className: "work-area lined" };
export const WING_SHAPE: Shape = { list: [10, 48], area: [80, 40, 397, 295], shift: [0, 0], narrowTop: 124, className: "work-area area" };

/** One line in the middle of the works beside the list. */
export const middle = (words: string, top: number, className = ""): HTMLElement => at(make("p", `work-center ${className}`, words), 110, top, 370);

/** The list of the original with the chosen work beside it, or below it on a phone. Works without a page only say so. A door opens another window. */
export function worksPage(bench: Bench, narrow: boolean, works: readonly string[], pages: Readonly<Record<string, Draw>>, own: () => Owned | undefined, shape = GEAR_SHAPE, doors: Readonly<Record<string, () => void>> = {}): Page {
  let shown = works.find((name) => pages[name])!;
  const [left, top, width, height] = shape.area;
  const list = narrow ? at(make("div", "work-list wrap"), 6, 8, width - 18) : at(make("div", "work-list works"), ...shape.list, 80, 310);
  const inside = at(make("div", "work-window"), ...shape.shift);
  const area = at(make("div", shape.className, inside), narrow ? -3 : left, narrow ? shape.narrowTop : top, width, height);
  const draw = (): void => {
    list.replaceChildren(...[...works, ...Object.keys(doors)].map((name) => {
      const one = make("button", `work-line${pages[name] || doors[name] ? "" : " later"}`, name);
      Object.assign(one, { type: "button", ariaPressed: String(name === shown), title: name });
      one.addEventListener("click", () => {
        if (doors[name]) return doors[name]();
        if (!pages[name]) return bench.tell(`${name} chưa mở: còn thiếu số liệu của bản gốc.`);
        shown = name;
        bench.closeTip();
        draw();
      });
      return one;
    }));
    /** The help keeps its place in the text while the work is drawn again. */
    const read = inside.dataset.work === shown ? inside.querySelector(".work-guide > .scroll")?.scrollTop ?? 0 : 0;
    inside.dataset.work = shown;
    inside.replaceChildren(...pages[shown]!(own()));
    const guide = inside.querySelector(".work-guide > .scroll");
    if (guide) guide.scrollTop = read;
  };
  return { view: make("div", "work-page", list, area), draw, work: () => shown };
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
      bench.place(name, thing, left, top, (from) => bench.pick(name, bagOf(bench.session.things, fits), from, (one) => { set(one?.id ?? 0); draw(); }, thing !== undefined), fits),
    binding(piece, others, words, act) {
      if (!piece.bound && others.some(({ bound }) => bound)) bench.ask(words, "Tiếp tục", act);
      else act();
    },
  };
}

type Spot = readonly [left: number, top: number, width: number];
/** The original has raising stars three times, each with places of its own. */
export interface StarSpots {
  readonly guide: readonly [left: number, top: number, width: number, height: number];
  readonly pieceName: Spot; readonly piece: Spot; readonly stoneName: Spot; readonly stone: Spot;
  readonly starsName: Spot; readonly stars: Spot; readonly rateName: Spot; readonly rate: Spot;
  readonly countName: Spot; readonly count: Spot; readonly mostName: Spot; readonly most: Spot; readonly auto: Spot; readonly go: Spot; readonly warning?: number;
}
export const GEAR_STARS: StarSpots = {
  guide: [115, 75, 355, 100], pieceName: [147, 197, 76], piece: [163, 225, 34], stoneName: [380, 197, 76], stone: [390, 225, 34], starsName: [147, 267, 65], stars: [220, 267, 27], rateName: [380, 269, 65], rate: [440, 269, 40],
  countName: [147, 295, 65], count: [147, 321, 50], mostName: [380, 295, 92], most: [390, 321, 50], auto: [253, 295, 80], go: [268, 351, 50], warning: 176,
};
export const PET_STARS: StarSpots = {
  guide: [115, 70, 355, 100], pieceName: [175, 204, 76], piece: [191, 234, 34], stoneName: [350, 204, 76], stone: [369, 234, 34], starsName: [156, 273, 85], stars: [255, 273, 20], rateName: [317, 273, 97], rate: [416, 273, 40],
  countName: [176, 299, 65], count: [191, 325, 50], mostName: [364, 299, 92], most: [364, 325, 50], auto: [267.5, 295, 80], go: [275.5, 354, 50],
};
export const WING_STARS: StarSpots = {
  guide: [10, 7, 377, 95], pieceName: [66, 110, 76], piece: [81, 136, 34], stoneName: [239, 110, 76], stone: [254, 136, 34], starsName: [66, 178, 65], stars: [139, 178, 27], rateName: [239, 178, 65], rate: [306, 178, 40],
  countName: [66, 205, 65], count: [81, 231, 50], mostName: [254, 205, 92], most: [254, 231, 50], auto: [158.5, 204, 80], go: [173.5, 253, 50],
};

/** Which stone raises the stars of what, and by which call. Some stones always lock the thing. */
export interface StarWay {
  readonly stone: number; readonly name: string; readonly always: boolean; readonly warning: string; readonly words: readonly [piece: string, stone: string];
  raise(id: number, stone: number, count: number, upTo?: number): Promise<{ readonly won: boolean; readonly stars: number }>;
}
export function starWork(bench: Bench, draw: () => void, guide: GuideName, gearPlace: GearPlace, spots: StarSpots, way: StarWay = {
  stone: STAR_STONE, name: "Thăng Tinh Thạch", always: false, warning: "Dùng Thăng Tinh Thạch khóa thì trang bị thăng cấp sao xong cũng sẽ khóa!", words: ["Trang bị", "Bảo thạch"], raise: (id, stone, count, upTo) => bench.work.star(id, stone, count, upTo),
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
    const missing = !piece ? `Hãy đặt ${way.words[0].toLowerCase()} vào ô.` : stars >= MOST_STARS ? "Đã đạt số sao cao nhất." : !thing ? `Trong túi không có ${way.name}.` : thing.count < count ? "Số lượng nguyên liệu không đủ!" : undefined;
    const rate = starRate(stars, count, isLucky(session.auras));
    const press = (target?: number) => (): void => binding(piece!, [way.always ? { ...thing!, bound: true } : thing!], way.warning, () => bench.run(async () => {
      const answer = await way.raise(piece!.id, thing!.id, count, target);
      bench.tell(answer.won ? `Thăng tinh thành công lên ${answer.stars} sao!` : `Thăng tinh thất bại! Hiện còn ${answer.stars} sao.`);
    }));
    const [names, value] = [(words: string, spot: Spot) => label(words, ...spot), (words: string, spot: Spot) => label(words, ...spot, "middle")];
    return [
      bench.guide(guide, ...spots.guide), ...(spots.warning ? [label(way.warning, 116, spots.warning, 360, "red middle")] : []),
      names(way.words[0], spots.pieceName), gearPlace(piece, spots.piece[0], spots.piece[1]), names(way.words[1], spots.stoneName), thingPlace(way.name, thing, spots.stone[0], spots.stone[1], isFit, (id) => { stone = id; }),
      names("Số sao hiện tại", spots.starsName), value(piece ? String(stars) : "", spots.stars), names("Tỷ lệ thành công", spots.rateName), value(piece && stars < MOST_STARS ? `${rate}%` : "", spots.rate),
      names("Số n.liệu", spots.countName), at(pieces.view, spots.count[0], spots.count[1]), names("Sao thăng t.đa", spots.mostName), at(upTo.view, spots.most[0], spots.most[1]),
      bench.action("Tự thăng", missing ?? (upTo.value() > stars || "Sao thăng tối đa phải cao hơn số sao hiện tại."), ...spots.auto, press(upTo.value())), bench.action("Thăng", missing ?? true, ...spots.go, press())];
  };
}
