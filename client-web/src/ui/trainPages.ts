/** The eight pages of the training window, with the places and words of the original. */
import { idOf, nameOf, skillPlaces } from "../game/pets.ts";
import { numberOf } from "../game/hero.ts";
import { whyNotRead } from "../game/petCare.ts";
import * as train from "../game/petTraining.ts";
import { Pill } from "../game/petTraining.ts";
import type { TrainPage } from "../game/trainPlaces.ts";
import { askBox, askPassword, choiceInput, showBox } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { number } from "./data.ts";
import { line, lines, press, stepper, type Spot } from "./exact.ts";
import { at } from "./original.ts";
import { CYAN, MOST_STONES, type TrainBoard } from "./trainBoard.ts";
import { lockedFirst } from "./trainSlots.ts";

type Draw = (board: TrainBoard) => readonly HTMLElement[];
const [EMPTY, WRONG] = ["Hãy đặt pet vào trước.", "Vui lòng đặt pet và vật phẩm chính xác!"];
const [UP, DOWN] = ["#00ff00", "#ff0000"];
const hundredths = (value: number): string => String(Math.round(value * 100) / 100);
const heads = (...all: readonly (readonly [words: string, spot: Spot])[]): readonly HTMLElement[] => all.map(([words, spot]) => line(words, spot));
const locked = (left: number, top: number): HTMLElement => line("(Đã khóa)", [left, top, 59, 20], { color: CYAN });
const anyPet = (): boolean => true;

/** What came out, and one button: the server keeps only a better number. */
function washedBox({ ui }: TrainBoard, title: string, name: string, { before, after }: train.Washed): void {
  const [colour, sign] = after > before ? [UP, "↑"] : after < before ? [DOWN, "↓"] : [UP, "-"];
  showBox(ui, "", coloured(`${title}\n${name}:${hundredths(before)} → {${colour}|${hundredths(after)}}{${colour}|${sign}}`), after > before ? "Ứng dụng" : "Hủy bỏ");
}

const stars: Draw = (board) => {
  const [place, pet] = board.mainPlace("Pet", [105.5, 215], anyPet, "Bạn chưa có pet.");
  const [star, blessing, clear] = [board.pill(Pill.star), board.pill(Pill.blessing), board.pill(Pill.clear)];
  const own = pet ? train.starsOf(pet) : 0;
  const odds = train.starOdds(own, train.isClever(board.session.auras));
  const add = (): void => board.run(async () => {
    const won = await train.addStar(board.session, pet!, star!.thing.id, blessing?.thing.id ?? 0);
    board.tell(won ? `Thăng cấp thành công lên ${own + 1} sao!` : "Cường hóa thất bại!");
  });
  const raise = (): void => (own >= train.RISKY_STAR && !blessing
    ? askBox(board.ui, "", "Khi số sao của pet >=8, nếu không dùng Nội Đơn Chúc Phúc, sau khi cường hóa thất bại thì số sao sẽ trở về 0, tiếp tục thao tác?", "Đồng ý", add) : add());
  const missing = pet ? "" : EMPTY;
  return [...heads(["Pet", [87, 183, 66, 18]], ["Nội Đơn Chúc Phúc", [175, 183, 86, 18]], ["Nội đơn", [264, 183, 66, 18]]),
    place, board.pillPlace("Nội Đơn Chúc Phúc", [192, 215], [Pill.blessing], "Trong túi không có Nội Đơn Chúc Phúc."), board.pillPlace("Nội đơn", [279.5, 215], [Pill.star, Pill.clear], "Trong túi không có nội đơn."),
    line(!pet ? "" : odds === undefined ? `Số sao hiện tại: ${own}, đã đạt số sao tối đa!` : `Số sao hiện tại: ${own}, xác suất thành công: ${odds}%`, [140, 254.5, 300, 20], { color: CYAN }),
    board.deed("Nâng", [153, 286, 51, 23], missing || (odds === undefined ? "Pet đã đạt số sao tối đa!" : star ? "" : "Hãy đặt nội đơn vào."), raise),
    board.deed("Tẩy", [214, 286, 51, 23], missing || (clear ? "" : "Cần Nội Đơn Phụng Hoàng ở ô nội đơn."), () => board.run(async () => { await train.clearStars(board.session, pet!, clear!.thing.id); board.tell("Số sao của pet đã về 0."); }))];
};

const FUSED_AT = [[114.5, 206.5], [114.5, 246.5], [290, 206.5], [290, 246.5]] as const;
const fusion = (openSenior: () => void): Draw => (board) => {
  const [place, pet] = board.mainPlace("Chính", [203.5, 221.5], anyPet, "Bạn chưa có pet.");
  const alike = pet ? train.alikeOf(pet, board.all) : [];
  const used = board.usedPets;
  const odds = pet && train.fusionOdds(train.rankOf(pet), numberOf(board.session.self, "pmLevel"));
  const others = FUSED_AT.map((corner, index) => {
    const own = used[index];
    return board.petPlace("Phụ", corner, own, () => (own ? [own] : alike.filter((one) => !board.used.includes(idOf(one)))), pet ? "Vui lòng đặt vào pet cùng loại!" : "Vui lòng đặt pet chính vào trước!",
      (id) => { const rest = board.used.filter((one) => one !== (own && idOf(own))); board.used = id ? [...rest, id] : rest; });
  });
  const join = (): void => {
    const kept = used.map(train.whyKept).find(Boolean);
    if (kept) { board.used = []; showBox(board.ui, "", [kept], "Đồng ý"); return board.draw(); }
    lockedFirst(board, "Bạn đã đặt vào pet đã khóa, pet sau khi dung hợp cũng sẽ khóa!", [pet!, ...used], () => board.run(async () => {
      const won = await train.fuse(board.session, pet!, used.map(idOf), false);
      board.used = [];
      board.tell(won ? "Dung hợp thành công!" : "Dung hợp thất bại!");
    }));
  };
  const missing = !pet ? "Vui lòng đặt pet chính vào trước!" : odds === undefined ? "Dung hợp đã đến giới hạn, không thể dung hợp!" : used.length < train.FUSED ? `Cần ${train.FUSED} pet phụ.` : "";
  return [...heads(["Phụ", [115, 183, 38, 18]], ["Chính", [200, 183, 38, 18]], ["Phụ", [287, 183, 38, 18]]), place, ...others,
    odds === undefined ? line(pet ? "Dung hợp đã đến giới hạn, không thể dung hợp!" : "", [84, 266, 280, 20], { color: CYAN, align: "center" }) : line(`Xác suất thành công: ${odds}%`, [152, 266, 134, 20], { color: CYAN, align: "center" }),
    board.deed("Hợp", [193, 291, 51, 23], missing, join), press("Dung hợp cao cấp", [354, 291, 80, 23], "main", openSenior, 11)];
};

const aptitudes: Draw = (board) => {
  const [place, pet] = board.mainPlace("Pet", [124, 219], train.isLocked, "Bạn không có pet nào đã khóa.");
  const pill = board.pill(Pill.aptitude);
  const all = pet ? train.aptitudesOf(pet) : [];
  const told = (title: string, amount: (one: train.Aptitude) => number): string => (pet ? `${title}\n${all.map((one) => `${one.name}:${amount(one)}`).join("\n")}` : "");
  return [...heads(["Pet", [124, 187, 66, 18]], ["Đơn dược", [290, 187, 66, 18]]), place, board.pillPlace("Đơn dược", [298, 219], [Pill.aptitude], "Trong túi không có Tẩy Tủy Đan."),
    lines(told("Tư chất tối đa:", ({ most }) => most), [22, 175, 105, 104]), lines(told("Tư chất cơ bản:", ({ own }) => own), [174, 175, 105, 104]), locked(101, 261), board.toldLine(201, 263),
    board.deed("Tẩy", [201, 286, 51, 23], pet && pill ? "" : WRONG, () => board.run(async () => {
      const [, kind] = train.pillOf(pill!.thing.template)!;
      const washed = await train.washAptitude(board.session, pet!, pill!.thing.id);
      if (washed.after > washed.before) board.told = "Tẩy tủy thành công!";
      washedBox(board, "Kết quả Tẩy Tủy Pet:", all[kind - 1]!.name, washed);
    }))];
};

const growth: Draw = (board) => {
  const [place, pet] = board.mainPlace("Pet", [127, 221], (one) => train.isLocked(one) && train.rankOf(one) >= train.Rank.green, "Bạn không có pet khóa nào từ màu lục trở lên.");
  const pill = board.pill(Pill.growth);
  return [...heads(["Pet", [127, 189, 66, 18]], ["P.C.H.Đơn", [295, 189, 66, 18]]), place, board.pillPlace("P.C.H.Đơn", [301, 221], [Pill.growth], "Trong túi không có Phẩm Chất Hồi Đơn."),
    lines(pet ? `\n\nHệ số phẩm chất hiện tại của pet:${hundredths(train.growthOf(pet))}` : "", [177, 177, 105, 86]), locked(104, 263), board.toldLine(204, 265),
    board.deed("Phục", [204, 288, 51, 23], pet && pill ? "" : WRONG, () => board.run(async () => {
      const washed = await train.washGrowth(board.session, pet!, pill!.thing.id);
      if (washed.after > washed.before) board.told = "Trùng sinh thành công!";
      washedBox(board, "Kết quả Trùng Sinh Pet:", "Phẩm chất", washed);
    }))];
};

const points: Draw = (board) => {
  const [place, pet] = board.mainPlace("Pet", [126, 224], (one) => train.isLocked(one) && train.isDivine(one), "Pet tẩy điểm phải là thần thú");
  const pill = board.pill(Pill.points);
  return [...heads(["Pet", [126, 192, 66, 18]], ["Q.N.Đơn", [295, 192, 66, 18]]), place, board.pillPlace("Q.N.Đơn", [300, 224], [Pill.points], "Trong túi không có Quy Nguyên Đơn (Thần Thú)."),
    lines(pet ? train.pointsOf(pet).map(([name, amount]) => `${name}: ${number.format(amount)}`).join("\n") : "", [176, 172, 105, 104]), locked(103, 266), board.toldLine(203, 270),
    board.deed("Tẩy", [203, 291, 51, 23], pet && pill ? "" : WRONG, () => board.run(async () => { await train.resetPoints(board.session, pet!, pill!.thing.id); board.told = "Tẩy điểm thành công."; }))];
};

const learning: Draw = (board) => {
  const [place, pet] = board.mainPlace("Pet", [125, 221], anyPet, "Bạn chưa có pet.");
  const { book } = board;
  const missing = !pet || !book ? "Vui lòng đặt pet và Ma Thú Yếu Quyết chính xác!" : whyNotRead(pet, book.row) ?? (skillPlaces(pet).includes(0) ? "" : "Không còn khung kỹ năng trống!");
  return [...heads(["Pet", [125, 188, 66, 18]], ["Yếu quyết", [290, 188, 66, 18]]), place, board.bookPlace("Yếu quyết", [299, 221], "Trong túi không có Ma Thú Yếu Quyết."),
    board.deed("Học", [201, 288, 51, 23], missing, () => board.run(async () => board.tell(await board.session.readPetBook(idOf(pet!), book!.thing.id))))];
};

const illusion: Draw = (board) => {
  const [place, pet] = board.mainPlace("Chính", [156, 219], (one) => train.isLocked(one) && train.rankOf(one) >= train.Rank.purple, "Bạn không có pet khóa nào từ màu tím trở lên.");
  const cost = pet && board.usedPets[0];
  const stone = board.pill(Pill.lucky);
  const most = Math.min(MOST_STONES, stone?.thing.count ?? 0);
  const count = (): number => { const put = stone && train.stoneFits(stone.thing.template, cost) ? Math.min(board.stones, most) : 0; return pet && cost ? train.usefulStones(pet, cost, put) : put; };
  const rate = line("", [261, 292, 180, 20], { color: CYAN });
  const showRate = (): void => { const odds = pet && cost && train.illusionOdds(pet, cost, count()); rate.textContent = odds === undefined ? "" : `Xác suất thành công: ${Math.round(odds * 10) / 10}%`; };
  showRate();
  const own = pet ? train.aptitudesOf(pet) : [];
  const kinds = at(choiceInput("Chọn tư chất ảo hóa", [["0", "Chọn tư chất ảo hóa"], ...train.APTITUDES.map(([, name], index) => [String(index + 1), name] as const)]), 80, 286, 118, 24);
  kinds.value = String(board.kind);
  kinds.addEventListener("change", () => { board.kind = Number(kinds.value); });
  const eat = (word: string): void => board.run(async () => {
    const [stones, kind] = [count(), board.kind];
    const made = await train.makeIllusion(board.session, pet!, idOf(cost!), stones ? stone!.thing.id : 0, stones, kind, word);
    [board.used, board.kind] = [[], 0];
    if (made === undefined) return board.tell("Ảo hóa thất bại!");
    const { name, own: base, more } = own[kind - 1]!;
    askBox(board.ui, "Kết quả Ảo Hóa：", coloured(`Tư chất ${name}：${base}+${more} → ${base}{${made >= more ? UP : DOWN}|+${made}}`), "Ứng dụng",
      () => board.run(() => train.keepIllusion(board.session, pet!)), undefined, "Bỏ qua");
  });
  const sure = (): void => {
    if (!board.kind) { if (kinds.showPicker) kinds.showPicker(); else kinds.focus(); return; }
    askBox(board.ui, "", `Sau khi ảo hóa thì pet phụ (${nameOf(cost!)}) sẽ mất, xác nhận ảo hóa?`, "Đồng ý", () => askPassword(board.ui, "Ảo Hóa", "Mã bảo vệ (Mặc định: 123456)", "Đồng ý", eat));
  };
  return [...heads(["Chính", [150, 187, 38, 18]], ["Đá MM", [202, 187, 50, 18]], ["Phụ", [270, 187, 38, 18]]),
    place, board.pillPlace("Đá MM", [212, 219], [Pill.lucky], "Trong túi không có Đá May Mắn.", ({ thing }) => train.stoneFits(thing.template, cost)),
    board.petPlace("Phụ", [270, 219], cost, () => (pet ? train.illusionPets(pet, board.all) : []), pet ? "Pet phụ phải từ màu tím trở lên, đang nghỉ và đã gỡ trang bị." : "Vui lòng đặt pet chính vào trước!", (id) => { board.used = id ? [id] : []; }),
    ...(stone ? [stepper([210, 257, 40, 20], "Số Đá May Mắn", count(), most, (value) => { board.stones = value; showRate(); })] : []), rate,
    lines(pet ? `Cơ bản + Tư chất ảo hóa:\n${own.map(({ name, own: base, more }) => `${name}:${base}+${more}`).join("\n")}` : "", [22, 172, 128, 104]),
    lines(cost ? `Tư chất cơ bản:\n${train.aptitudesOf(cost).map(({ name, own: base, feathers }) => `${name}:${base + feathers}`).join("\n")}` : "", [310, 172, 110, 104]),
    locked(121, 261), kinds, board.deed("Ảo hóa", [202, 286, 51, 23], pet && cost ? "" : WRONG, sure)];
};

export const ELEMENTS = ["Quang", "Ám", "Phong", "Địa", "Thủy", "Hỏa"] as const;
const elements: Draw = (board) => {
  const [place, pet] = board.mainPlace("Đổi Pet", [211, 197], anyPet, "Bạn chưa có pet.");
  const now = pet ? numberOf(pet, "element") : 0;
  if (board.element === now) board.element = 0;
  const kinds = at(choiceInput("Chọn Nguyên Tố đổi", [["0", "Chọn Nguyên Tố"], ...ELEMENTS.map((name, index) => [String(index + 1), name] as const).filter(([value]) => Number(value) !== now)]), 245, 240, 95, 24);
  kinds.value = String(board.element);
  kinds.addEventListener("change", () => { board.element = Number(kinds.value); });
  return [line("Đổi Pet", [185, 175, 86, 20], { align: "center" }), place, line("Chọn Nguyên Tố đổi：", [116, 243, 129, 20]), kinds,
    line(`Bạc cần： ${pet ? number.format(train.elementCost(numberOf(pet, "level"))) : ""}`, [78, 265, 300, 20], { color: "#00ffff", align: "center" }),
    board.deed("Đổi", [203, 287, 50, 23], "", () => {
      if (!pet) return board.tell("Đạt Pet vào");
      if (!board.element) return board.tell("Chọn Nguyên Tố cần đổi");
      board.run(() => train.changeElement(board.session, pet, board.element));
    })];
};

export const pagesOf = (openSenior: () => void): Readonly<Record<TrainPage, Draw>> =>
  ({ "Cường Hóa": stars, "Dung Hợp": fusion(openSenior), "Tẩy Luyện": aptitudes, "Phục Sinh": growth, "Tẩy Điểm": points, "Kỹ Năng": learning, "Ảo Hóa": illusion, "Nguyên Tố": elements });
