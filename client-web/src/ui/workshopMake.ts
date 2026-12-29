/** Making gear: the kinds at the left, their recipes, and the three materials. */
import { CLASSES } from "../game/classes.ts";
import type { Owned } from "../game/items.ts";
import { bagOf, bestFill, GROUPS, mayUse, type Rates, type Recipe } from "../game/workshop.ts";
import { make, wordsOf } from "./dom.ts";
import { label, sample, type Bench, type Page } from "./bench.ts";
import { at } from "./original.ts";

const PLACES = [9, 49, 90];
/** Where the four chances stand. */
const RATES = [68, 138, 208, 278];
/** A needed material may have any level. */
const ANY = -1;
/** The first line of the list of classes shows the gear of all. */
const ALL = 0;
const QUALITIES = [["green", "Lục"], ["blue", "Lam"], ["purple", "Tím"], ["orange", "Cam"]] as const;

export function makePage(bench: Bench, narrow: boolean): Page {
  const { craft, session, work } = bench;
  let hero = ALL;
  let group = -1;
  let type = 0;
  let recipe: Recipe | undefined;
  let placed: readonly number[] = [0, 0, 0];
  let rates: Rates | string = "";
  /** For which materials the chances were asked. */
  let asked = "";

  const tree = make("div", "work-list scroll framed tree");
  const list = make("div", "work-list scroll framed");
  const everyone = Object.assign(make("option", "", "Chọn nghề"), { value: String(ALL) });
  const classes = make("select", "work-class", everyone, ...CLASSES.map(({ id, name }) => Object.assign(make("option", "", name), { value: String(id) })));
  classes.ariaLabel = "Nghề nghiệp";
  classes.value = String(hero);
  const [detail, chances] = [make("div", "area"), make("div", "area")];
  const view = narrow
    ? make("div", "work-page", at(tree, 6, 6, 150, 158), at(list, 162, 6, 196, 158), at(classes, 6, 170, 150), at(detail, 52, 198, 260, 235), at(chances, 3, 434, 357, 67))
    : make("div", "work-page", at(tree, 7, 5, 96, 307), at(list, 107, 5, 94, 205), at(classes, 107, 213, 95, 27), at(detail, 210, 5, 253, 235), at(chances, 106, 245, 357, 67));

  const recipesOf = (kind: number): readonly Recipe[] => craft.recipes.filter(([, , one, , fits]) => one === kind && (hero === ALL || fits.includes(hero)));
  const line = (words: string, isOn: boolean, press: () => void, className = ""): HTMLButtonElement => {
    const one = make("button", `work-line ${className}`, ...(className ? [make("i"), make("span", "", words)] : [words]));
    Object.assign(one, { type: "button", ariaPressed: String(isOn) });
    one.addEventListener("click", press);
    return one;
  };
  const fill = (one: Recipe): void => { placed = bestFill(one, session.things).map((thing) => thing?.id ?? 0); };
  /** The materials lie ready as soon as a recipe is chosen. */
  const choose = (next: Recipe | undefined): void => {
    [recipe, placed, rates, asked] = [next, [0, 0, 0], "", ""];
    if (next) fill(next);
    draw();
  };
  const chooseType = (next: number): void => { type = next; list.scrollTop = 0; choose(undefined); };
  classes.addEventListener("change", () => { everyone.textContent = "Tất cả"; hero = Number(classes.value); chooseType(recipesOf(type).length > 0 ? type : 0); });

  const drawTree = (): void => tree.replaceChildren(...GROUPS.flatMap(([name, types], index) => [
    line(name, index === group, () => { group = index === group ? -1 : index; draw(); }, "head"),
    ...(index === group ? types.filter(([one]) => recipesOf(one).length > 0).map(([one, words]) => line(words, one === type, () => chooseType(one), "inner")) : []),
  ]));
  const drawList = (): void => list.replaceChildren(...(type ? recipesOf(type).map((one) => line(`${one[1]} (${one[3]})`, one === recipe, () => choose(one))) : []));

  const fits = (one: Recipe, index: number) => (thing: Owned): boolean => thing.template === one[5][index]![0] && thing.count >= one[5][index]![1] && mayUse(one[3], thing);
  const materials = (one: Recipe): readonly (Owned | undefined)[] =>
    one[5].map(([, count], index) => { const thing = bench.owned(placed[index]!); return thing && count > 0 && fits(one, index)(thing) ? thing : undefined; });
  const isFull = (one: Recipe, all: readonly (Owned | undefined)[]): boolean => one[5].every(([, count], index) => count === 0 || all[index]);

  const askRates = (one: Recipe, all: readonly (Owned | undefined)[]): void => {
    const key = JSON.stringify([one[0], ...all.map((thing) => [thing?.id ?? 0, thing?.color ?? 0])]);
    if (bench.busy || key === asked) return;
    [asked, rates] = [key, "Đang tính tỷ lệ..."];
    work.rates(one[0], all).then((answer) => answer, (error: unknown) => wordsOf(error)).then((answer) => { if (key === asked) { rates = answer; drawChances(one, all); } });
  };
  const drawChances = (one: Recipe | undefined, all: readonly (Owned | undefined)[]): void => {
    const boxes = QUALITIES.map(([quality, name], index) => {
      const box = at(make("output", "field work-rate", typeof rates === "string" ? "0%" : `${rates[index]}%`), RATES[index]!, 9, 65, 18);
      box.dataset.quality = quality;
      box.title = name;
      return box;
    });
    const ready = !one ? "Hãy chọn món đồ muốn chế." : !isFull(one, all) ? "Không đủ nguyên liệu." : typeof rates !== "string" || rates;
    const press = (): void => bench.run(async () => {
      await work.make(one![0], all);
      asked = "";
      if (!isFull(one!, materials(one!))) fill(one!);
      bench.tell(`Chế tạo thành công ${one![1]}!`);
    });
    chances.replaceChildren(label("Tỷ lệ phẩm chất", 4, 10, 62), ...boxes, ...(bench.busy ? [at(make("div", "work-bar", make("i")), 32, 40, 183, 16)] : []), bench.resting("Chế", ready, 297, 37, 50, press));
  };
  const frame = (): readonly HTMLElement[] => [label("Vật phẩm", 8, 12, 61), label("Nguyên liệu cần", 8, 75, 95), label("Đặt nguyên liệu", 8, 140, 94)];
  const drawDetail = (one: Recipe): readonly (Owned | undefined)[] => {
    const all = materials(one);
    const set = (index: number, id: number): void => { placed = placed.map((old, at) => (at === index ? id : old)); draw(); };
    detail.replaceChildren(
      ...frame(), bench.place("Vật phẩm", sample(true, one[0]), 9, 36, (from) => bench.show(sample(true, one[0]), from)), at(make("p", "work-label work-made", one[1]), 48, 44, 196),
      ...one[5].flatMap(([template, count], index) => (count > 0 ? [bench.place("Cần", sample(false, template, ANY, count), PLACES[index]!, 101, (from) => bench.show(sample(false, template, ANY), from))] : [bench.place("Cần", undefined, PLACES[index]!, 101)])),
      ...one[5].map(([template, count], index) => bench.place("Nguyên liệu", all[index], PLACES[index]!, 166, count > 0
        ? (from) => bench.pick("Đặt nguyên liệu", bagOf(session.things, (thing) => thing.template === template && fits(one, index)(thing)), from, (thing) => set(index, thing?.id ?? 0), all[index] !== undefined) : undefined, ({ equipment, template: own }) => !equipment && count > 0 && own === template)),
      bench.action("Tự đặt ng.liệu", true, 10, 206, 99, () => {
        fill(one);
        if (!isFull(one, materials(one))) bench.tell("Không đủ nguyên liệu trong túi.");
        draw();
      }, "pay"));
    return all;
  };
  function draw(): void {
    drawTree();
    drawList();
    if (!recipe) {
      detail.replaceChildren(...frame(), bench.place("Vật phẩm", undefined, 9, 36), ...PLACES.flatMap((left) => [bench.place("Cần", undefined, left, 101), bench.place("Nguyên liệu", undefined, left, 166)]),
        bench.action("Tự đặt ng.liệu", "Hãy chọn món đồ muốn chế.", 10, 206, 99, () => undefined, "pay"));
      return drawChances(undefined, []);
    }
    const all = drawDetail(recipe);
    if (isFull(recipe, all)) askRates(recipe, all);
    else [rates, asked] = ["", ""];
    drawChances(recipe, all);
  }
  return { view, draw };
}
