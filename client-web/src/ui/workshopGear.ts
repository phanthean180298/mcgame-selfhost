/** Changing gear: the list of the original at the left, the chosen work at the right. The chosen piece stays when the work changes. */
import type { Owned } from "../game/items.ts";
import { bagOf, DIAMOND, diamondFor, gearOf, HOLE_COST, HOLES, isGem, isLucky, levelOf, MOST_STARS, SOUL_COST, soulProblem, soulStoneFor, soulWords, STAR_STONE, starRate, type SoulChange } from "../game/workshop.ts";
import { label, sample, stepper, type Bench, type Page } from "./bench.ts";
import { itemRow, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { at, tick } from "./original.ts";

const WORKS = ["Đục lỗ", "Thăng cấp", "Chữ ký", "Đổi ng.tố", "Đổi l.hồn", "Đổi khóa", "Phân giải", "Đổi chất lượng", "Thăng tinh", "Khảm nạm", "Thăng Hoa T.Bị", "Đổi khắc chế"] as const;
type Work = (typeof WORKS)[number];
const LINE = 370;

export function gearPage(bench: Bench, narrow: boolean): Page {
  const { craft, session, work } = bench;
  let shown: Work = "Đục lỗ";
  let gear = 0;
  let [diamond, stone, soulStone] = [0, 0, 0];
  let part = false;
  let soul: SoulChange | undefined;
  /** The holes belong to one piece as it was when they were read. */
  let holes: { readonly key: string; readonly all?: readonly number[] } = { key: "" };
  let gems: ReadonlyMap<number, number> = new Map();
  let marked = 0;
  const pieces = stepper("Số nguyên liệu", 5, 1, 5, () => draw());
  const upTo = stepper("Sao thăng tối đa", 1, 1, MOST_STARS, () => draw());
  const list = at(make("div", narrow ? "work-list wrap" : "work-list"), narrow ? 6 : 10, 8, narrow ? 352 : 80);
  const area = narrow ? at(make("div", "work-area"), -3, 150, LINE, 330) : at(make("div", "work-area"), 95, 5, LINE, 312);
  const view = make("div", "work-page", list, area);

  const own = (): Owned | undefined => { const thing = bench.owned(gear); return thing && gearOf(session.things, craft).includes(thing) ? thing : undefined; };
  const chosenOf = (id: number, fits: (thing: Owned) => boolean): Owned | undefined => { const thing = bench.owned(id); return thing && fits(thing) ? thing : undefined; };
  const choose = (id: number): void => { [gear, gems, marked, soul, diamond, soulStone] = [id, new Map(), 0, undefined, 0, 0]; draw(); };
  const gearPlace = (piece: Owned | undefined, left: number, top: number): HTMLElement =>
    bench.place("Trang bị", piece, left, top, (from) => bench.pick("Trang bị", gearOf(session.things, craft), from, (one) => choose(one?.id ?? 0), piece !== undefined));
  const thingPlace = (name: string, thing: Owned | undefined, left: number, top: number, fits: (one: Owned) => boolean, set: (id: number) => void): HTMLElement =>
    bench.place(name, thing, left, top, (from) => bench.pick(name, bagOf(session.things, fits), from, (one) => { set(one?.id ?? 0); draw(); }, thing !== undefined));
  const middle = (words: string, top: number, className = ""): HTMLElement => at(make("p", `work-center ${className}`, words), 6, top, LINE - 12);

  const readHoles = (piece: Owned): readonly number[] | undefined => {
    const key = `${piece.id}`;
    if (holes.key === key) return holes.all;
    holes = { key };
    work.holes(piece.id).then((all) => { if (holes.key === key) { holes = { key, all }; draw(); } }, (error: unknown) => { if (holes.key === key) holes = { key: "" }; bench.tell(wordsOf(error)); });
    return undefined;
  };
  /** Asks first when something bound would bind the piece. */
  const binding = (piece: Owned, others: readonly Owned[], words: string, act: () => void): void => {
    if (!piece.bound && others.some(({ bound }) => bound)) bench.ask(words, "Tiếp tục", act);
    else act();
  };

  function drawHole(piece: Owned | undefined): readonly HTMLElement[] {
    const all = piece && readHoles(piece);
    const drilled = all?.filter((one) => one >= 0).length ?? 0;
    const most = piece ? craft.gear[piece.template]![0] : HOLES;
    const isFit = (one: Owned): boolean => one.template === DIAMOND && (!all || levelOf(one) >= diamondFor(drilled));
    const thing = chosenOf(diamond, isFit);
    const words = !piece ? "Đặt trang bị đã khóa vào ô." : !piece.bound ? "Chỉ có trang bị khóa mới có thể đục lỗ!" : !all ? "Đang xem số lỗ..."
      : drilled >= most ? `Số lỗ hiện tại: ${drilled}, số lỗ đã đạt giới hạn` : `Số lỗ hiện tại: ${drilled}, cần: Kim cương cấp ${diamondFor(drilled)} trở lên`;
    const press = (): void => bench.run(async () => {
      await work.dig(piece!.id, thing!.id);
      holes = { key: "" };
      bench.tell("Đục lỗ thành công!");
    });
    return [
      bench.guide("hole", 144, 10), label("Trang bị gốc", 20, 160, 94), gearPlace(piece, 50, 190), label("Kim Cương tương ứng", 236, 160, 120), thingPlace("Kim Cương", thing, 279, 190, isFit, (id) => { diamond = id; }),
      middle(words, 234), middle(`Cần bạc: ${number.format(HOLE_COST)}`, 254, "soft"),
      at(bench.action("Đục", "main", piece?.bound === true && all !== undefined && drilled < most && thing !== undefined, press), 155, 284, 60)];
  }
  function drawStar(piece: Owned | undefined): readonly HTMLElement[] {
    const isFit = (one: Owned): boolean => one.template === STAR_STONE;
    const thing = chosenOf(stone, isFit) ?? bagOf(session.things, isFit)[0];
    const [stars, count] = [piece?.stars ?? 0, pieces.value()];
    const ready = piece !== undefined && thing !== undefined && stars < MOST_STARS && thing.count >= count;
    const rate = starRate(stars, count, isLucky(session.auras));
    const press = (target?: number) => (): void => binding(piece!, [thing!], "Dùng Thăng Tinh Thạch khóa thì trang bị thăng cấp sao xong cũng sẽ khóa!", () => bench.run(async () => {
      const answer = await work.star(piece!.id, thing!.id, count, target);
      bench.tell(answer.won ? `Thăng tinh thành công lên ${answer.stars} sao!` : `Thăng tinh thất bại! Hiện còn ${answer.stars} sao.`);
    }));
    const words = piece && stars >= MOST_STARS ? "Trang bị đã đạt số sao cao nhất." : thing && thing.count < count ? "Số lượng nguyên liệu không đủ!" : piece && stars >= 7 ? "Từ 8 sao trở lên, thất bại sẽ về 0 sao." : "";
    return [
      bench.guide("star", 144, 10), middle("Dùng Thăng Tinh Thạch khóa thì trang bị cũng sẽ khóa!", 87, "warm"), middle(words, 106, "short"),
      label("Trang bị", 23, 132, 94), gearPlace(piece, 53, 156), label("Bảo thạch", 250, 132, 94), thingPlace("Thăng Tinh Thạch", thing, 280, 156, isFit, (id) => { stone = id; }),
      label("Số sao hiện tại", 20, 202, 96), at(make("p", "work-big", piece ? String(stars) : "-"), 122, 200, 30),
      label("Tỷ lệ thành công", 232, 202, 100), at(make("p", "work-big", piece && stars < MOST_STARS ? `${rate}%` : "-"), 336, 200, 34),
      label("Số n.liệu", 20, 230, 94), at(pieces.view, 25, 251), label("Sao thăng t.đa", 250, 230, 94), at(upTo.view, 255, 251),
      at(bench.action("Tự thăng", "plain", ready && upTo.value() > stars, press(upTo.value())), 140, 234, 88), at(bench.action("Thăng", "main", ready, press()), 151, 284, 66)];
  }
  function drawGems(piece: Owned | undefined): readonly HTMLElement[] {
    const all = piece && readHoles(piece);
    const used = (id: number): number => [...gems.values()].filter((one) => one === id).length;
    const left = (hole: number) => (one: Owned): boolean => isGem(one, craft) && one.count > used(one.id) - (gems.get(hole) === one.id ? 1 : 0);
    const put = (hole: number, id: number): void => { gems = new Map([...gems].filter(([other]) => other !== hole).concat(id > 0 ? [[hole, id]] : [])); draw(); };
    const remove = (hole: number): void => {
      const gem = all![hole - 1]!;
      itemRow(false, gem).then((row) => bench.ask(`Xác định dùng ${number.format(Math.round((craft.gems[gem]?.[1] ?? 0) / 5))} vàng để tháo gỡ: ${row?.[0] ?? "bảo thạch"}?`, "Tháo", () => bench.run(async () => {
        holes = { key: `${piece!.id}`, all: await work.takeGem(piece!.id, hole) };
        marked = 0;
        bench.tell("Tháo gỡ bảo thạch thành công.");
      }))).catch((error: unknown) => bench.tell(wordsOf(error)));
    };
    const places = Array.from({ length: HOLES }, (_, index) => {
      const [hole, inside, x, y] = [index + 1, all?.[index] ?? -1, 66 + (index % 5) * 50, 192 + Math.floor(index / 5) * 46];
      if (inside > 0) {
        const one = bench.place(`Lỗ ${hole}`, sample(false, inside), x, y, () => { marked = marked === hole ? 0 : hole; draw(); });
        one.classList.toggle("marked", marked === hole);
        return one;
      }
      const one = inside < 0 ? bench.place(`Lỗ ${hole} chưa đục`, undefined, x, y)
        : bench.place(`Lỗ ${hole}`, bench.owned(gems.get(hole) ?? 0), x, y, (from) => bench.pick("Bảo thạch", bagOf(session.things, left(hole)), from, (gem) => put(hole, gem?.id ?? 0), gems.has(hole)));
      one.classList.toggle("shut", inside < 0);
      return one;
    });
    const chosen = [...gems].filter(([, id]) => bench.owned(id));
    const press = (): void => binding(piece!, chosen.map(([, id]) => bench.owned(id)!), "Nếu khảm nạm bảo thạch đã khóa thì trang bị khảm nạm xong cũng sẽ khóa!", () => bench.run(async () => {
      const after = await work.setGems(piece!.id, new Map(chosen), all!);
      const done = after.filter((gem, index) => gem !== all![index]).length;
      [holes, gems] = [{ key: `${piece!.id}`, all: after }, new Map()];
      bench.tell(`Khảm nạm thành công ${done} bảo thạch!`);
    }));
    const words = !piece ? "Đặt trang bị vào ô." : !all ? "Đang xem số lỗ..." : all.every((one) => one < 0) ? "Trang bị chưa có lỗ. Hãy đục lỗ trước." : "Bấm lỗ trống để đặt ngọc, bấm viên đã khảm rồi bấm Tháo để gỡ.";
    return [
      bench.guide("gem", 144, 10), middle("Khảm ngọc đã khóa thì trang bị cũng sẽ khóa!", 70, "warm"), middle(words, 88),
      label("Trang bị", 137, 113, 94), gearPlace(piece, 167, 137), at(make("p", "work-label", "Bảo thạch"), 9, 216, 56), ...places,
      at(bench.action("Khảm", "main", all !== undefined && chosen.length > 0, press), 113, 284, 64), at(bench.action("Tháo", "plain", marked > 0 && (all?.[marked - 1] ?? 0) > 0, () => remove(marked)), 193, 284, 64)];
  }
  const levels = new Map<number, number>();
  function drawSoul(piece: Owned | undefined): readonly HTMLElement[] {
    if (piece && !levels.has(piece.template)) itemRow(true, piece.template).then((row) => { levels.set(piece.template, row?.[3] ?? 0); draw(); }).catch((error: unknown) => bench.tell(wordsOf(error)));
    const level = piece && levels.get(piece.template);
    const wanted = level === undefined ? 0 : soulStoneFor(level);
    const isFit = (one: Owned): boolean => one.template === wanted;
    const thing = chosenOf(soulStone, isFit) ?? bagOf(session.things, isFit)[0];
    const [problem, stones] = [piece && soulProblem(piece, craft), part ? 2 : 1];
    const press = (): void => bench.run(async () => {
      soul = await work.soul(piece!.id, thing!.id, part);
      if (soul.kept) bench.tell(soul.better ? `Đổi linh hồn thành công thành: ${soulWords(soul.kind, soul.amount)}` : "Kết quả thấp hơn, thuộc tính linh hồn không đổi.");
    });
    const answer = (yes: boolean) => (): void => bench.run(async () => {
      const news = soul!;
      soul = undefined;
      await work.keepSoul(yes);
      if (yes) bench.tell(`Đổi linh hồn thành công thành: ${soulWords(news.kind, news.amount)}`);
    });
    const now = middle(piece ? (problem ?? `Hiện tại: ${piece.soul ? soulWords(...piece.soul) : "chưa rõ"}`) : "Đặt trang bị tím Trác Việt trở lên, đã khóa.", 108, problem ? "short" : "");
    if (soul && !soul.kept && piece) return [
      bench.guide("soul", 144, 10), now, gearPlace(piece, 167, 137), middle("Kết quả đổi thuộc tính linh hồn:", 190), middle(soulWords(soul.kind, soul.amount), 212, "work-big"),
      at(bench.action("Áp dụng", "main", true, answer(true)), 85, 250, 90), at(bench.action("Không ứng dụng", "plain", true, answer(false)), 190, 250, 120)];
    const ways = make("div", "work-ways", tick("Đổi hoàn toàn", !part, () => { part = false; draw(); }), tick("Đổi một phần", part, () => { part = true; draw(); }));
    return [
      bench.guide("soul", 144, 10), now, label("Trang bị gốc", 22, 173, 94), gearPlace(piece, 52, 196), label("Ng.liệu cần", 137, 173, 94),
      bench.place("Nguyên liệu cần", wanted ? sample(false, wanted, 0, stones) : undefined, 167, 196, wanted ? (from) => bench.show(sample(false, wanted), from) : undefined),
      label("Đặt ng.liệu", 249, 173, 94), thingPlace("Linh Hồn Thạch", thing, 279, 196, isFit, (id) => { soulStone = id; }),
      at(ways, 20, 240, 120), at(make("p", "soft", `Cần bạc: ${number.format(SOUL_COST * stones)}`), 160, 249, 190),
      at(bench.action("Đổi", "main", piece !== undefined && !problem && thing !== undefined && thing.count >= stones, press), 155, 284, 60)];
  }

  const PAGES: Partial<Readonly<Record<Work, (piece: Owned | undefined) => readonly HTMLElement[]>>> = { "Đục lỗ": drawHole, "Thăng tinh": drawStar, "Khảm nạm": drawGems, "Đổi l.hồn": drawSoul };
  function draw(): void {
    list.replaceChildren(...WORKS.map((name) => {
      const one = make("button", `work-line${PAGES[name] ? "" : " later"}`, name);
      Object.assign(one, { type: "button", ariaPressed: String(name === shown) });
      one.addEventListener("click", () => {
        if (!PAGES[name]) return bench.tell(`${name} chưa có trong bản mới.`);
        shown = name;
        bench.closeTip();
        draw();
      });
      return one;
    }));
    area.replaceChildren(...PAGES[shown]!(own()));
  }
  return { view, draw };
}
