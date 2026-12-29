/** What is done with a thing of the bag: using, splitting, locking, throwing away and selling, with the questions of the original in the middle of the screen. */
import { forPet, hasMore, hindrance, isBox, useOf, usesMany } from "../game/bag.ts";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { LONGEST_NAME, REACHED, SPECIALS, type Special } from "../game/special.ts";
import { isTreasureMap } from "../game/treasure.ts";
import { askBox, askPassword, askWord, attempt, choiceInput, countInput, nameInput } from "./ask.ts";
import { itemRow, roads, type ItemRow } from "./data.ts";
import { wordsOf } from "./dom.ts";

/** Things of a better quality than this are sold only with the second password. */
const PLAIN = 2;
/** Above blue. Some things have no colour of their own: then this one tells it. */
const isPrecious = (thing: Owned, row?: ItemRow): boolean => (row === undefined || row[4] < 0 ? thing.color : row[4]) > PLAIN;
const NOT_USED = "Chưa dùng được vật phẩm này.";
const FOR_PET = "Vật phẩm này bạn không dùng được! Món này dành cho pet: giữ Ctrl rồi nhấp đôi, hoặc bấm nút túi cạnh ảnh pet rồi bấm vào món đồ.";

export class BagDeeds {
  private treasure: import("./treasurePanel.ts").TreasurePanel | undefined;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  run(asked: Promise<unknown>, failed: string): void { void attempt(this.session, this.tell, asked, failed); }
  private withRow({ equipment, template }: Owned, done: (row: ItemRow) => void | Promise<void>): void {
    itemRow(equipment, template).then((row) => (row ? done(row) : this.tell("Không thể sử dụng vật phẩm này"))).catch((error: unknown) => this.tell(wordsOf(error)));
  }

  use(thing: Owned): void {
    this.withRow(thing, async (row) => {
      const { session } = this;
      const kind = useOf(thing, row[6], row[7]);
      /** Gear of pets goes onto the pet at once, as in the original. */
      if (!kind && thing.equipment && forPet(row[6])) return this.wearOnPet(thing);
      if (!kind) return this.tell(forPet(row[6]) ? FOR_PET : "Vật phẩm này bạn không dùng được!");
      const stop = hindrance(session.self, row[3], row[5]);
      if (stop) return this.tell(stop);
      const isMap = isTreasureMap(thing);
      if ((isMap || (kind === "one" && isBox(thing, row[7]))) && hasMore(session.things, thing)) {
        const most = await session.boxesToOpen(thing.id);
        if (most > 1) return this.askCount("Mở", 1, most, (count) => this.openBoxes(thing, count, isMap));
      }
      if (isMap) return this.openTreasure(thing);
      const using = (count: number): void => this.run(session.use(thing.id, count, false), NOT_USED);
      if (kind === "wear") return this.run(session.wear(thing.id), "Chưa mặc được.");
      if (kind === "missing") return this.tell("Cách dùng món này chưa có trong bản mới.");
      if (kind === "many") return this.askCount("Dùng", thing.count, thing.count, using);
      if (kind === "special") return this.askSpecial(SPECIALS.get(thing.template)!, thing.count);
      if (kind === "ask") return askBox(this.ui, "Dùng", "Tẩy điểm?", () => using(1));
      if (kind === "one") return using(1);
      this.run(session.useSpecial(kind === "target" ? "itemToTarget" : kind === "invitation" ? "useWeddingBag" : "useRedBag", thing.id), NOT_USED);
    });
  }
  /** On the pet that was pointed at, or on the one that fights. */
  useOnPet(thing: Owned, pet = this.session.pet): void {
    this.withRow(thing, (row) => {
      if (!forPet(row[6])) return this.tell("Vật phẩm này pet không dùng được!");
      if (thing.equipment) return this.wearOnPet(thing, pet);
      if (row[9] !== undefined) return this.tell("Sách này được học ở trang Kỹ Năng của cửa sổ Luyện pet.");
      if (!(pet > 0)) return this.tell("Hiện không có pet đang trong trạng thái chiến đấu.");
      const using = (count: number): void => this.run(this.session.use(thing.id, count, true, pet), NOT_USED);
      if (usesMany(thing)) return this.askCount("Dùng cho pet", 1, thing.count, using);
      using(1);
    });
  }
  private wearOnPet(thing: Owned, pet = this.session.pet): void {
    if (!(pet > 0)) return this.tell("Pet không tồn tại.");
    this.run(this.session.dressPet(pet, thing.id), "Chưa mặc được cho pet.");
  }
  lock(thing: Owned): void {
    if (thing.bound) return this.tell("Món này đã khóa.");
    this.run(this.session.bind(thing.id), "Chưa khóa được.");
  }
  drop(thing: Owned): void {
    const question = "Xác nhận hủy vật phẩm này?";
    const send = (word = ""): void => this.run(this.session.drop(thing.id, word), "Chưa vứt được.");
    itemRow(thing.equipment, thing.template).then((row) => {
      if (isPrecious(thing, row)) askPassword(this.ui, "Xóa vật phẩm", send, { question }); else askBox(this.ui, "", question, () => send());
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  splitTo(thing: Owned, to: number): void {
    this.askCount("Tách", 1, thing.count - 1, (count) => this.run(this.session.split(thing.place, to, count), "Chưa tách được."));
  }
  sort(): void { askBox(this.ui, "Sắp xếp", "Xác nhận sắp xếp túi đồ?", () => this.run(this.session.sortBag(), "Chưa sắp xếp được.")); }
  /** With Ctrl a thing is sold without a question, but a precious one always wants the second password. */
  sell(thing: Owned, paid: number, atOnce: boolean): void {
    if (paid === 0) return this.tell("Cửa hàng không mua món này.");
    this.withRow(thing, (row) => {
      const send = (second?: string): void => this.run(this.session.sell(thing.id, second), "Chưa bán được.");
      if (isPrecious(thing, row)) return askPassword(this.ui, "Bán vật phẩm", send, { question: "Xác nhận bán vật phẩm này?" });
      if (atOnce) return send();
      askBox(this.ui, "Bán vật phẩm", "Xác nhận bán vật phẩm này?", () => send());
    });
  }

  private askCount(title: string, first: number, most: number, done: (count: number) => void): void {
    askWord(this.ui, title, `Chọn số lượng (tối đa ${most})`, countInput(first, most), (count) => done(Number(count)));
  }
  private openBoxes(thing: Owned, count: number, isMap: boolean): void {
    if (isMap) return void this.openTreasure(thing, count).catch((error: unknown) => this.tell(wordsOf(error)));
    this.run(count > 1 ? this.session.openBoxes(thing.id, count) : this.session.use(thing.id, 1, false), NOT_USED);
  }
  private async openTreasure(map: Owned, count = 1): Promise<void> {
    const { TreasurePanel } = await import("./treasurePanel.ts");
    this.treasure ??= new TreasurePanel(this.session, this.ui, this.tell);
    await (count > 1 ? this.treasure.openMany(map, count) : this.treasure.use(map));
  }
  /** The things that want a name, a map or a yes first. */
  private async askSpecial({ asks, call, words, args, many }: Special, most: number): Promise<void> {
    const send = (answer: string, count: number): void => this.run(this.session.ask(call, ...args(answer, count)), NOT_USED);
    if (asks === "sure") return askBox(this.ui, "Dùng", words, () => send("", 1));
    const answered = (answer: string): void => { if (many && most > 1) this.askCount("Dùng", 1, most, (count) => send(answer, count)); else send(answer, 1); };
    askWord(this.ui, "Dùng", words, asks === "name" ? nameInput(LONGEST_NAME) : choiceInput(words, await this.reached()), answered);
  }
  private async reached(): Promise<readonly (readonly [string, string])[]> {
    const { names } = await roads();
    return REACHED.flatMap((id) => (names[id] ? [[String(id), names[id]] as const] : []));
  }
}
