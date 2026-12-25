/** Magic weapons, with the list of the original: level, dismantling, repair, refining, skills, moving and rolling numbers, and rank 8. */
import type { Owned } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import { bagOf, type GuideName } from "../game/workshop.ts";
import { BAGS, chargeOf, levelProblem, MagicWorkshop, magicOf, moveCost, moveProblem, numbersOf, refund, RESET, resetProblem, spiritFor, Stone, topOf, type Kind } from "../game/workshopMagic.ts";
import { choiceInput } from "./ask.ts";
import { cyan, label, numbers, sample, type Bench, type Page } from "./bench.ts";
import { itemRow, number, skillRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { at } from "./original.ts";
import { toolsOf, worksPage, type Draw } from "./workshopParts.ts";
import { refineWork } from "./workshopRefine.ts";

const WORKS = ["Thăng cấp", "Phân giải", "Sửa chữa", "Tẩy luyện thần khí", "Tái thiết kỹ năng", "Chuyển thuộc tính", "Tái lập thuộc tính", "Tăng Vòng Thần Khí"];
type Skills = readonly (readonly [place: number, skill: number, name: string])[];

export function magicPage(bench: Bench, narrow: boolean): Page {
  const { craft, session } = bench;
  const magic = new MagicWorkshop(bench.work, session);
  let [weapon, target, stone, bag, place] = [0, 0, 0, 0, 0];
  let known: { readonly weapon: number; readonly all?: Skills } = { weapon: 0 };
  const draw = (): void => page.draw();
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const own = (): Owned | undefined => magicOf(session.things, craft, "any").find(({ id }) => id === weapon);
  const only = (thing: Owned | undefined, kind: Kind): Owned | undefined => (thing && magicOf(session.things, craft, kind).includes(thing) ? thing : undefined);
  const weaponPlace = (kind: Kind, thing: Owned | undefined, left: number, top: number, set = (id: number): void => { [weapon, place] = [id, 0]; }): HTMLElement =>
    bench.place("Thần khí", thing, left, top, (from) => bench.pick("Thần khí", magicOf(session.things, craft, kind), from, (one) => { set(one?.id ?? 0); draw(); }, thing !== undefined));
  const isStone = (template: number) => (one: Owned): boolean => one.template === template;
  const pile = (template: number): Owned | undefined => chosenOf(stone, isStone(template)) ?? [...bagOf(session.things, isStone(template))].sort((one, two) => two.count - one.count)[0];
  const stonePlace = (name: string, template: number, left: number, top: number): HTMLElement => thingPlace(name, pile(template), left, top, isStone(template), (id) => { stone = id; });
  const guide = (name: GuideName): HTMLElement => bench.guide(name, 115, 70, 355, 100);
  const spirit = (): number => numberOf(session.self, "spirituality");
  const short = (count: number, template: number): string | undefined => ((pile(template)?.count ?? 0) < count ? `Cần ${count} viên trong một ô túi.` : undefined);
  const poor = (cost: number): string | undefined => (spirit() < cost ? "Không đủ điểm thần tu." : undefined);
  const EMPTY = "Hãy đặt thần khí chính vào ô.";

  const drawLevel: Draw = (chosen) => {
    const piece = only(chosen, "main");
    const problem = piece ? levelProblem(piece) : EMPTY;
    const cost = piece && !problem ? spiritFor(piece.stars) : 0;
    return [
      guide("magicLevel"), label("Trang bị thăng", 260, 212, 76), weaponPlace("main", piece, 277, 238), cyan("(Thần khí phải khóa)", 242, 278, 117),
      cyan(`Thần tu: ${number.format(spirit())}`, 182, 318), cyan(`Điểm thần tu cần: ${cost > 0 ? number.format(cost) : ""}`, 312, 318),
      bench.action("Thăng", problem ?? poor(cost) ?? true, 269, 351, 50, () => bench.run(async () => { bench.tell(`Thăng cấp thần khí thành công lên cấp ${await magic.raise(piece!.id)}!`); }))];
  };
  const drawApart: Draw = (piece) => {
    const isBag = (one: Owned): boolean => BAGS.has(one.template);
    const bags = chosenOf(bag, isBag);
    const press = (thing: Owned, words: string, bagged: boolean) => (): void => bench.askSecond(words, "Phân giải", (second) => bench.run(async () => {
      const [template, count] = await magic.dismantle(thing.id, bagged, second);
      [weapon, bag] = bagged ? [weapon, 0] : [0, bag];
      bench.tell(`Phân giải thành công, nhận ${count} ${(await itemRow(false, template))?.[0] ?? "viên đá"}!`);
    }));
    const isMain = only(piece, "main") !== undefined;
    const gives = isMain ? `Nhận lại ${number.format(refund(piece!.stars))} điểm thần tu và 1 Thâm Lam Tinh hoặc Thâm Hồng Tinh.` : "Nhận 1 Thâm Lam Tinh.";
    const stoneBack = piece && sample(false, Stone.repair);
    return [
      guide("magicApart"), label("Trang bị gốc", 174, 217, 76), weaponPlace("any", piece, 195, 243), label("Vật phẩm nhận", 337, 217, 76), bench.place("Vật phẩm nhận", stoneBack, 358, 243, stoneBack && ((from) => bench.show(stoneBack, from))),
      bench.action("Giải", piece ? true : "Hãy đặt thần khí vào ô.", 269, 252, 50, press(piece!, `Xác nhận phân giải trang bị này? Thần khí sẽ mất. ${gives}`, false)),
      label("Phân giải túi thần khí phụ", 174, 290, 144), thingPlace("Túi thần khí phụ", bags, 195, 315, isBag, (id) => { bag = id; }),
      bench.action("Giải", bags ? true : "Hãy đặt túi thần khí phụ vào ô.", 269, 323, 50, press(bags!, `Phân giải cả ${bags?.count ?? 0} túi trong ô này? Mỗi túi cho 1 Thâm Lam Tinh.`, true))];
  };
  const drawRepair: Draw = (piece) => [
    guide("magicRepair"), label("Thần khí sửa", 175, 217, 75), weaponPlace("any", piece, 195, 243), label("Thâm Lam Tinh", 330, 217, 91), stonePlace("Thâm Lam Tinh", Stone.repair, 358, 243),
    bench.action("Sửa", piece ? short(1, Stone.repair) ?? true : "Hãy đặt thần khí vào ô.", 269, 351, 50, () => bench.run(async () => { await magic.repair(piece!.id, pile(Stone.repair)!.id); bench.tell("Sửa thần khí thành công!"); }))];

  const readSkills = (piece: Owned): Skills | undefined => {
    if (known.weapon === piece.id) return known.all;
    known = { weapon: piece.id };
    magic.skills(piece.id).then((all) => Promise.all(all.map(async ([at_, skill]) => [at_, skill, (await skillRow(skill))?.[0] ?? `Kỹ năng ${skill}`] as const)))
      .then((all) => { if (known.weapon === piece.id) { known = { weapon: piece.id, all }; draw(); } }, (error: unknown) => { known = { weapon: 0 }; bench.tell(wordsOf(error)); });
    return undefined;
  };
  const drawSkill: Draw = (chosen) => {
    const piece = only(chosen, "main");
    const all = piece && readSkills(piece);
    const now = all?.find(([one]) => one === place) ?? all?.[0];
    const problem = !piece ? EMPTY : !all ? "Đang xem kỹ năng..." : !now ? "Thần khí này chưa có kỹ năng trưởng thành." : short(1, Stone.skill);
    const choice = choiceInput("Kỹ năng tái thiết", now ? all!.map(([one, , name]) => [String(one), name]) : [["0", "Chọn kỹ năng thiết lập lại"]]);
    choice.className = "work-class";
    if (now) choice.value = String(now[0]);
    choice.addEventListener("change", () => { place = Number(choice.value); });
    const press = (): void => bench.ask(`Xác nhận tái thiết lập kỹ năng thần khí: ${(all?.find(([one]) => one === Number(choice.value)) ?? now!)[2]}?`, "Tái thiết", () => bench.run(async () => {
      const skill = await magic.rollSkill(piece!.id, pile(Stone.skill)!.id, Number(choice.value));
      known = { weapon: 0 };
      bench.tell(`Tái thiết lập kỹ năng thần khí thành công, nhận được kỹ năng: ${(await skillRow(skill))?.[0] ?? skill}`);
    }));
    return [
      guide("magicSkill"), label("Kỹ năng tái thiết", 165, 217, 95), weaponPlace("main", piece, 195, 243), label("Thâm Hồng Tinh", 326, 217, 98), stonePlace("Thâm Hồng Tinh", Stone.skill, 358, 243), cyan("(Thần khí phải khóa)", 161, 283, 117),
      at(choice, 146, 345, 120, 27), bench.action("T.thiết", problem ?? true, 274, 348, 50, press)];
  };
  const drawMove: Draw = (chosen) => {
    const from = only(chosen, "main");
    const to = only(bench.owned(target), "main");
    const cost = from ? moveCost(from.stars) : 0;
    const problem = !from || !to ? "Hãy đặt hai thần khí chính cùng loại vào hai ô." : moveProblem(from, to) ?? short(1, Stone.move) ?? poor(cost);
    const press = (): void => bench.askSecond("Sau khi chuyển thuộc tính thì thần khí bên trái sẽ mất, thần khí bên phải sẽ khóa, xác nhận tiến hành chuyển thuộc tính thần khí?", "Chuyển", (second) => bench.run(async () => {
      await magic.move(from!.id, to!.id, pile(Stone.move)!.id, second);
      [weapon, target] = [target, 0];
      bench.tell("Hoán chuyển thành công");
    }));
    return [
      guide("magicMove"), label("Thần khí gốc", 173, 217, 75), weaponPlace("main", from, 195, 243), label("H.T.Thạch", 266, 217, 59), stonePlace("Hoán Thần Thạch", Stone.move, 278, 243),
      label("Thần khí mục tiêu", 323, 217, 103), weaponPlace("main", to, 358, 243, (id) => { target = id; }), cyan(`Điểm thần tu cần: ${from ? number.format(cost) : ""}`, 230.5, 318),
      bench.action("Chuyển", problem ?? true, 269, 345, 50, press)];
  };
  const drawNumbers: Draw = (chosen) => {
    const piece = only(chosen, "main");
    const problem = !piece ? EMPTY : resetProblem(piece) ?? short(RESET.stones, Stone.reset) ?? poor(RESET.spirit);
    const press = (): void => bench.run(async () => {
      const news = await magic.rollNumbers(piece!.id, pile(Stone.reset)!.id);
      bench.offer("Kết quả khôi phục thuộc tính:", [numbers("Hiện tại", piece!.bonuses), numbers("Mới", news)], async (yes) => { if (yes) await magic.keepNumbers(); }, "Đã áp dụng thuộc tính mới.");
    });
    return [
      guide("magicReset"), label("Chờ tái lập thần khí", 185, 216, 112), weaponPlace("main", piece, 225, 243), label("Tinh Hồn Thạch", 307, 216, 93), stonePlace("Tinh Hồn Thạch", Stone.reset, 318, 243),
      ...(piece ? [at(numbers("Điểm thuộc tính hiện tại:", piece.bonuses), 113, 236, 106), at(numbers("Giới hạn thuộc tính:", topOf(craft.magic[piece.template]!)), 372, 236, 106)] : []),
      cyan(`Số Tinh Hồn Thạch cần: ${RESET.stones}`, 247, 287), cyan(`Điểm thần tu cần: ${number.format(RESET.spirit)}`, 247, 312), bench.action("Tái lập", problem ?? true, 269, 351, 50, press)];
  };
  const drawRank: Draw = (chosen) => {
    const piece = only(chosen, "main");
    const charge = piece && chargeOf(piece, craft);
    const next = typeof charge === "object" ? charge : undefined;
    const [life, speed] = piece ? numbersOf(piece) : [0, 0];
    const problem = !piece ? EMPTY : typeof charge === "string" ? charge : short(next![2], Stone.rank) ?? poor(next![3]);
    const side = (title: string, hp: number, quick: number, left: number): HTMLElement => at(make("p", "work-gift", `${title}\nGiới hạn HP: ${number.format(hp)}\nTốc: ${number.format(quick)}`), left, 247, 130);
    return [
      guide("magicRank"), label("Tăng Vòng Thần Khí", 192, 180, 117), weaponPlace("main", piece, 233, 206), label("Pha Lê Thần Giới", 295, 180, 98), stonePlace("Pha Lê Thần Giới", Stone.rank, 323, 206),
      ...(next ? [side("Thuộc tính", life, speed, 165), at(make("i", "work-arrow"), 300, 262), side("Thuộc tính sau", next[0], Math.max(speed, next[1]), 325),
        at(make("p", "work-gift cyan", `Số Pha Lê Thần Giới cần: ${next[2]}\nĐiểm thần tu cần: ${number.format(next[3])}\nTỉ lệ thành công: ${next[4]}%`), 205, 297, 200)]
        : [at(make("p", "work-gift yellow", "Điều kiện\n1.Thần khí chính vòng 7\n2.Cấp độ thần khí là 20\n3.Thuộc tính thần khí đạt max"), 205, 260, 200)]),
      bench.action("Bổ sung", problem ?? true, 268, 350, 55, () => bench.run(async () => { bench.tell(await magic.charge(piece!.id, pile(Stone.rank)!.id)); }))];
  };
  const refine = refineWork(bench, magic, draw, (thing, left, top) => weaponPlace("sub", thing, left, top));
  const page: Page = worksPage(bench, narrow, WORKS, {
    "Thăng cấp": drawLevel, "Phân giải": drawApart, "Sửa chữa": drawRepair, "Tẩy luyện thần khí": (piece) => refine(only(piece, "sub")), "Tái thiết kỹ năng": drawSkill,
    "Chuyển thuộc tính": drawMove, "Tái lập thuộc tính": drawNumbers, "Tăng Vòng Thần Khí": drawRank,
  }, own);
  return page;
}
