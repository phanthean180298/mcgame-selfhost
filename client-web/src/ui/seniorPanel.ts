/** "Dung hợp cao cấp", the window of the original for joining four or more pets at once. */
import "./seniorPanel.css";
import { lying, Places } from "../game/items.ts";
import { idOf, inOrder, nameOf, type Pet } from "../game/pets.ts";
import * as train from "../game/petTraining.ts";
import { petsOn } from "../game/trainPlaces.ts";
import type { Session } from "../game/session.ts";
import { attempt, showBox } from "./ask.ts";
import { make, wordsOf } from "./dom.ts";
import { box as tickBox, line, press, told } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { petItem } from "./petPick.ts";
import { petTip } from "./tips.ts";
import { GUIDES } from "./trainGuides.ts";
import type { TrainBag } from "./trainBag.ts";
import { Desk, lockedFirst, petSlot, thingSlot } from "./trainSlots.ts";

const SIZE = { width: 500, height: 353 };
const [ON_PAGE, ROW] = [8, 28];
const NO_MAIN = "Bạn không có pet lam hoặc tím.";
const RANKS: Readonly<Record<number, string>> = { [train.Rank.green]: "green", [train.Rank.blue]: "blue", [train.Rank.purple]: "purple", [train.Rank.orange]: "orange" };

export class SeniorPanel {
  private box: HTMLElement | undefined;
  private readonly inside = make("div", "pet-page");
  private readonly desk: Desk;
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private main = 0;
  private chosen: ReadonlySet<number> = new Set();
  private pile = 0;
  private page = 0;
  private turn = 0;
  private isBusy = false;
  private readonly putMain = (id: number): void => { [this.main, this.chosen, this.page] = [id, new Set(), 0]; this.draw(); };
  private readonly putPile = (one: Seen | undefined): void => { this.pile = one?.thing.id ?? 0; this.draw(); };
  private readonly draw = (): void => void this.redraw().catch((error: unknown) => this.tell(wordsOf(error)));

  constructor(private readonly session: Session, readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly bag: TrainBag) { this.desk = new Desk(() => this.box, bag); }

  /** Opens with the pet of the training window where that one can be joined this way. The bag beside that window fills this one too. */
  show(main: number, beside: HTMLElement | undefined): void {
    this.empty();
    const pet = this.session.pets.get(main);
    if (pet && train.mostSenior(train.rankOf(pet))) this.main = main;
    if (!this.box) {
      this.box = originalWindow("Dung hợp cao cấp", SIZE, () => this.close(), at(make("div", "well"), 14, 40, 472, 298), this.inside);
      this.box.classList.add("train-box");
      for (const changed of [this.session.petsChanged, this.session.thingsChanged]) changed.add(this.draw);
    }
    showWindow(this.ui, this.box, beside);
    this.draw();
  }
  close(): void {
    if (!this.box) return;
    for (const changed of [this.session.petsChanged, this.session.thingsChanged]) changed.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
    this.bag.serve(undefined);
  }
  private empty(): void { [this.main, this.chosen, this.pile, this.page] = [0, new Set(), 0, 0]; }

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const { things, pets } = this.session;
    const piles = await Promise.all([...lying(things, Places.bag).values(), ...lying(things, Places.pet).values()].filter(({ equipment, template }) => !equipment && train.pillOf(template)?.[0] === train.Pill.spirit).map(see));
    if (turn !== this.turn || !this.box) return;
    const all = inOrder(pets);
    const pet = pets.get(this.main);
    const others = pet ? petsOn("Dung Hợp", train.alikeOf(pet, all)) : [];
    this.chosen = new Set(others.map(idOf).filter((id) => this.chosen.has(id)));
    this.inside.replaceChildren(...this.left(pet, all, others, piles), ...this.right(others));
    this.bag.serve({
      pets: [{ isFull: pet !== undefined, pets: () => this.mains(all), none: NO_MAIN, put: this.putMain }],
      pills: [{ takes: ({ thing }) => train.pillOf(thing.template)?.[0] === train.Pill.spirit, put: this.putPile }], holds: (id) => id === this.main,
    });
  }
  private mains(all: readonly Pet[]): readonly Pet[] { return petsOn("Dung Hợp", all.filter((one) => train.mostSenior(train.rankOf(one)) > 0)); }
  private left(pet: Pet | undefined, all: readonly Pet[], others: readonly Pet[], piles: readonly Seen[]): readonly HTMLElement[] {
    const [rank, count] = [pet ? train.rankOf(pet) : 0, this.chosen.size];
    const most = train.mostSenior(rank);
    const wanted = train.seniorPills(rank, Math.min(count, most));
    const pile = piles.find(({ thing }) => thing.id === this.pile);
    const odds = count < train.FUSED ? undefined : train.seniorOdds(rank, count) ?? 100;
    const isAll = others.length > 0 && count === others.length;
    const turnAll = (): void => { this.chosen = new Set(isAll ? [] : others.map(idOf)); this.draw(); };
    return [
      line("Pet chính", [39, 60, 58, 20]), line("Nội Đơn Tinh Linh", [99, 60, 106, 20]),
      petSlot(this.desk, { head: "Pet chính", left: 39, top: 81, pet, pets: () => this.mains(all), none: NO_MAIN, put: this.putMain }),
      thingSlot(this.desk, { head: "Nội Đơn Tinh Linh", left: 109, top: 81, on: pile, things: () => piles, none: "Trong túi không có Nội Đơn Tinh Linh.", put: this.putPile }),
      line(count ? `Cần ${wanted} viên Nội Đơn Tinh Linh` : "", [24, 117, 164, 18], { align: "center" }),
      Object.assign(press("Hợp", [67, 140, 51, 23], "plain", () => this.join(pet, others.filter((one) => this.chosen.has(idOf(one))), most, wanted, pile)), { disabled: this.isBusy }),
      line("T.lệ th.công", [189, 83, 71, 20]), line(odds === undefined ? "" : `${odds}%`, [259, 83, 46, 20]),
      line("Pet phụ", [189, 113, 50, 20]), line(pet ? `${count}/${most}` : "", [259, 113, 46, 20], count > most ? { color: "#ff0000" } : {}),
      line("Chọn/Bỏ", [189, 143, 55, 20]), Object.assign(tickBox("", [259, 143, 20, 16], isAll, turnAll), { ariaLabel: "Chọn hoặc bỏ hết pet phụ", disabled: others.length === 0 }),
      told(GUIDES["Dung hợp cao cấp"], [24, 188, 280, 140])];
  }
  private right(others: readonly Pet[]): readonly HTMLElement[] {
    const pages = Math.max(1, Math.ceil(others.length / ON_PAGE));
    this.page = Math.max(0, Math.min(this.page, pages - 1));
    this.turner.show(this.page, pages);
    const rows = others.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((pet, index) => this.row(pet, index));
    return [at(make("div", "area", at(make("div", "senior-head"), 8, 8, 151, 18), line("Pet phụ", [33, 8, 77, 18], { color: "#fbca45", align: "center" }), line("Chọn", [110, 8, 49, 18], { color: "#fbca45", align: "center" }), ...rows, at(this.turner.view, 9, 250)), 309, 50, 167, 278)];
  }
  private row(pet: Pet, index: number): HTMLElement {
    const id = idOf(pet);
    const turn = (): void => {
      const isOn = this.chosen.has(id);
      const kept = isOn ? undefined : train.whyKept(pet);
      if (kept) return showBox(this.ui, "", [kept]);
      this.chosen = new Set(isOn ? [...this.chosen].filter((one) => one !== id) : [...this.chosen, id]);
      this.draw();
    };
    const picture = slot(petItem(pet), turn);
    picture.style.zoom = "0.8";
    const name = line(nameOf(pet), [27, 4, 77, 20], { align: "center" });
    const quality = RANKS[train.rankOf(pet)];
    if (quality) name.dataset.quality = quality;
    return at(make("div", "senior-row", hint(picture, () => petTip(pet)), name, Object.assign(tickBox("", [120, 7, 20, 16], this.chosen.has(id), turn), { ariaLabel: `Chọn ${nameOf(pet)}` })), 8, 26 + index * ROW, 151, ROW);
  }
  /** After a try everything lies outside again, as in the original. */
  private join(pet: Pet | undefined, used: readonly Pet[], most: number, wanted: number, pile: Seen | undefined): void {
    if (!pet) return this.tell("Vui lòng đặt pet chính vào");
    if (used.length < train.FUSED) return this.tell("Ít nhất 4 pet phụ");
    if (used.length > most) return this.tell("Vượt quá số lượng dung hợp tối đa, vui lòng bớt pet phụ");
    if (!pile || pile.thing.count < wanted) return this.tell(`Cần ${wanted} viên Nội Đơn Tinh Linh`);
    const kept = used.map(train.whyKept).find(Boolean);
    if (kept) return showBox(this.ui, "", [kept]);
    lockedFirst(this, "Bạn đã đặt vào pet khóa, sau khi dung hợp thì pet mới cũng sẽ khóa!", [pet, ...used], () => {
      this.isBusy = true;
      const joined = train.fuse(this.session, pet, used.map(idOf), true).then((won) => this.tell(won ? "Dung hợp thành công" : "Dung hợp thất bại"));
      this.empty();
      this.draw();
      void attempt(this.session, this.tell, joined, "Chưa làm được việc này.").finally(() => { this.isBusy = false; this.draw(); });
    });
  }
}
