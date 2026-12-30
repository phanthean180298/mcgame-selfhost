/** The windows of a talk with a person in the places of the original: what they say and offer, their services, their menus and their quests. */
import "./talk.css";
import { numberOf } from "../game/hero.ts";
import { isFighting, numbersOf, idOf } from "../game/pets.ts";
import { afterTaking } from "../game/questHandIn.ts";
import { healPrice, type Health } from "../game/questWords.ts";
import type { Dict } from "../game/battle.ts";
import type { Session, TalkEvents } from "../game/session.ts";
import { QuestState, type Menu, type QuestLine, type Talk } from "../game/talk.ts";
import { askBox, askPassword } from "./ask.ts";
import { incomes, loopRow, npcRow, number, questRow, type QuestRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { faceOf, offerWindow, stockOf } from "./questOffer.ts";
import { sayOver, type Spot } from "./sayBubble.ts";

/** The names of the kinds of people, by their number. */
const KINDS: Readonly<Record<number, string>> = { 1: "Nhiệm vụ", 2: "Shop", 3: "Bưu kiện", 4: "Chế tạo", 5: "Rao bán", 6: "Kỹ năng", 7: "Kho", 8: "Trị liệu", 9: "Dịch chuyển", 10: "Chiến đấu", 11: "Nhiệm vụ gia tộc", 12: "Thu thập", 13: "Bảng thông báo", 14: "Đố vui", 16: "Sức sống" };
const [HEAL, TRAVEL, TUTOR] = [8, 9, 16];
/** The server opens these itself: shop, mail box, auction and bank. */
const OPENED: ReadonlySet<number> = new Set([2, 3, 5, 7]);
const [CHEST, BOUNTIES] = [7, 13];
/** People whose service is a window of this client: the head of a class teaches skills, the quiz master takes names. */
export const [SKILLS, QUIZ] = [6, 14];
const HEALINGS = ["Trị liệu nhân vật", "Trị liệu pet", "Trị liệu nhân vật và pet"];
const UPRIGHT = "(max-width: 560px)";
const SIZE = { width: 278, height: 398 };
interface Row { readonly words: string; readonly state?: number; readonly press: () => void }
interface Form { readonly title: string; readonly name: string; readonly npc: number; readonly words: string; readonly label: string; readonly rows: readonly Row[]; readonly kind?: { readonly name: string; readonly press: () => void } }
interface Places { readonly name: readonly [number, number, number]; readonly words: readonly [number, number, number, number]; readonly label: readonly [number, number]; readonly list: readonly [number, number]; readonly leave: number }
/** The windows of the original differ by a few dots: a talk, a service, and a menu of the server. */
const PLACES: Readonly<Record<"talk" | "service" | "menu", Places>> = {
  talk: { name: [87, 35, 171], words: [14, 98, 248, 108], label: [15, 210], list: [32, 233], leave: 357 },
  service: { name: [84, 35, 173], words: [11, 93, 255, 117], label: [22, 215], list: [32, 241], leave: 364 },
  menu: { name: [84, 35, 173], words: [14, 98, 248, 110], label: [19, 209], list: [32, 233], leave: 357 },
};

export class Conversation implements TalkEvents {
  private box: HTMLElement | undefined;
  /** Grows with every window, so a slow answer never opens over a newer one. */
  private turn = 0;
  onBounties: () => void = () => undefined;
  /** Windows of this client, by the kind of the person who opens them. */
  doors: Readonly<Record<number, () => void>> = {};

  constructor(private readonly session: Session, private readonly ui: HTMLElement, readonly tell: (words: string) => void, private readonly world: { headOf(id: string): Spot | undefined; aboutOf(id: string): { readonly name: string } | undefined }) {}

  /** Somebody without quests goes straight to the service, or only says a word. */
  open(talk: Talk): void {
    if (talk.quests.length + talk.loops.length > 0) return void this.show(() => this.talkWindow(talk));
    if (this.serves(talk.type)) return this.serve(talk);
    this.close();
    npcRow(talk.npc).then(([, words]) => this.speak(talk.npc, talk.name, words || "Ngươi cần gì?")).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  menu({ npc, name, words, choices }: Menu): void {
    void this.show(async () => this.form("menu", { title: name, label: name, name: this.world.aboutOf(`npc${npc}`)?.name || name, npc, words, rows: choices.map(({ label, func }) => ({ words: label, press: () => void this.run(() => this.session.choose(func)) })) }));
  }
  /** A menu that the game itself makes. The person may be a creature of an event, with the face and words of a kind. */
  offer({ npc, name, words, rows }: Omit<Form, "title" | "label" | "kind">): void {
    void this.show(async () => this.form("menu", { title: name, label: name, name, npc, words: words || (await npcRow(npc))[1], rows: rows.map(({ words: line, press }) => ({ words: line, press: () => { this.close(); press(); } })) }));
  }
  say(npc: number, words: string): void {
    this.close();
    this.speak(npc, "", words);
  }
  missing(name: string): void {
    this.close();
    this.tell(`${name} hiện chưa mở.`);
  }
  close(): void {
    this.turn += 1;
    dropWindow(this.box);
    this.box = undefined;
  }

  private speak(npc: number, name: string, words: string): void {
    if (words && !sayOver(this.ui, () => this.world.headOf(`npc${npc}`), words)) this.tell(name ? `${name}: ${words}` : words);
  }
  private serves(type: number): boolean { return type === HEAL || type === TRAVEL || type === TUTOR || type === BOUNTIES || type in this.doors || OPENED.has(type); }
  private serve(talk: Talk): void {
    if (talk.type === CHEST) {
      this.close();
      return askPassword(this.ui, "Mở kho", (word) => void this.run(() => this.session.openChest(talk.npc, word)));
    }
    if (talk.type === BOUNTIES) { this.close(); return this.onBounties(); }
    const door = this.doors[talk.type];
    if (door) { this.close(); return door(); }
    if (OPENED.has(talk.type)) return void this.run(() => this.session.openService(talk.npc));
    if (this.serves(talk.type)) return void this.show(() => this.serviceWindow(talk));
    this.missing(KINDS[talk.type] ?? talk.name);
  }

  private async talkWindow(talk: Talk): Promise<HTMLElement> {
    const [[, words], rounds] = await Promise.all([npcRow(talk.npc), Promise.all(talk.loops.map(async (loop) => ({ loop, row: await loopRow(loop) })))]);
    const kind = KINDS[talk.type];
    return this.form("talk", {
      title: "Đối thoại", name: talk.name, npc: talk.npc, words, label: "Nhiệm vụ",
      ...(kind ? { kind: { name: kind, press: () => this.serve(talk) } } : {}),
      rows: [
        ...rounds.map(({ loop, row }) => ({ words: `${row?.[0] ?? `Nhiệm vụ ${loop}`}[Vòng]`, state: QuestState.open, press: () => void this.run(() => this.takeRound(loop, talk.npc)) })),
        ...talk.quests.map((quest) => ({ words: quest.name, state: quest.state, press: () => void this.show(() => this.questWindow(talk, quest)) })),
      ],
    });
  }
  private async takeRound(loop: number, npc: number): Promise<void> {
    if (!(await this.session.takeLoop(loop, npc))) throw new Error("Vòng này chưa đến lúc nhận lại.");
  }
  private async serviceWindow({ npc, name, type }: Talk): Promise<HTMLElement> {
    const [, words, ways] = await npcRow(npc);
    const choose = (choice: number) => (): void => void this.run(() => this.session.service(npc, choice));
    const [title, label, rows] = type === HEAL ? ["Trị liệu", "Chọn cách trị liệu", HEALINGS.map((line, index) => ({ words: line, press: () => void this.heal(npc, index + 1) }))] as const
      : type === TRAVEL ? ["Chuyển đến", "Chọn điểm đến", ways.map(([choice, place, cost]) => ({ words: `${place} cần dùng: ${number.format(cost)}`, press: choose(choice) }))] as const
      : ["Người tiến cử đăng ký", "Đăng ký quan hệ tiến cử", [{ words: "Tiến cử thành viên nhóm", press: choose(1) }]] as const;
    return this.form("service", { title, name, npc, words, label, rows });
  }
  /** Tells the price first, as the original does. */
  private async heal(npc: number, choice: number): Promise<void> {
    try {
      const { self, pets } = this.session;
      const fighter = [...pets.values()].find((pet) => idOf(pet) === this.session.pet) ?? [...pets.values()].find(isFighting);
      if (choice === 2 && !fighter) return this.tell("Bạn không có pet chiến đấu!");
      const prices = await incomes();
      const own = choice === 2 ? 0 : healPrice(healthOf(self, self), prices);
      const pet = choice === 1 || !fighter ? 0 : healPrice(healthOf(fighter, numbersOf(fighter)), prices);
      this.close();
      if (own + pet <= 0) return this.tell(choice === 2 ? "HP pet chiến đấu hiện đã đầy!" : "HP hiện đã đầy!");
      askBox(this.ui, "Trị liệu", `Cần dùng số ngân phiếu hoặc bạc là ${number.format(own + pet)}`, () => void this.run(() => this.session.service(npc, choice)));
    } catch (error) { this.tell(wordsOf(error)); }
  }
  private async questWindow(talk: Talk, quest: QuestLine): Promise<HTMLElement> {
    const [{ session }, { npc, name }] = [this, talk];
    const [[icon], row] = await Promise.all([npcRow(npc), questRow(quest.id)]);
    if (!row) throw new Error(`Chưa có lời của nhiệm vụ ${quest.name}.`);
    const loop = row[8]?.loop;
    const loopIs = loop === undefined ? undefined : await loopRow(loop);
    return offerWindow({
      npc: { name, icon }, name: quest.name, state: quest.state, row, progress: session.quests.get(quest.id), stock: stockOf(session), job: numberOf(session.self, "classId"),
      round: loop !== undefined && loopIs && session.loops.has(loop) ? { name: loopIs[0], done: session.loops.get(loop)!, most: loopIs[1] } : undefined,
      take: () => void this.run(() => this.takeQuest(talk, quest, row)),
      finish: (gift) => void this.run(() => this.handIn(talk, quest, row, gift)),
      drop: () => askBox(this.ui, "Bỏ nhiệm vụ", `Xác nhận từ bỏ nhiệm vụ: ${quest.name}?`, () => void this.run(() => session.dropQuest(quest.id), `Đã bỏ nhiệm vụ ${quest.name}.`)),
      tell: this.tell,
    }, matchMedia(UPRIGHT).matches, () => this.close());
  }
  /** A quest that is done once it was taken is handed in with the same press. */
  private async takeQuest(talk: Talk, quest: QuestLine, row: QuestRow): Promise<void> {
    const { turn } = this;
    const next = afterTaking(await this.session.takeQuestFrom(quest.id, talk.npc, row[6].length > 0), row, talk.npc);
    if (next === "hand in") return this.handIn(talk, quest, row);
    this.tell(`Đã nhận nhiệm vụ ${quest.name}.`);
    if (next === "ask" && turn === this.turn) await this.show(() => this.questWindow(talk, { ...quest, state: QuestState.done }));
  }
  private async handIn({ npc, name }: Talk, quest: QuestLine, row: QuestRow, gift?: number): Promise<void> {
    await this.session.finishQuest(quest.id, npc, gift);
    this.speak(npc, name, row[3]);
    this.tell(`Đã trả nhiệm vụ ${quest.name}.`);
  }

  private async form(shape: keyof typeof PLACES, { title, name, npc, words, label, rows, kind }: Form): Promise<HTMLElement> {
    const places = PLACES[shape];
    const [icon] = await npcRow(npc);
    const lines = rows.map(({ words: line, state, press }) => {
      const row = make("button", "", ...(state === undefined ? [] : [make("i", `quest-state s${state}`)]), make("span", "", line));
      row.type = "button";
      row.addEventListener("click", press);
      return row;
    });
    const box = originalWindow(title, SIZE, () => this.close(),
      at(faceOf(icon), 26, 37, 50, 50), at(make("strong", "who", name), ...places.name),
      ...(kind ? [at(button(kind.name, "pay", kind.press), 87, 61)] : []),
      at(make("div", "area words scroll", words), ...places.words), at(make("span", "asks", label), ...places.label),
      at(make("div", "thin scroll choices", ...lines), ...places.list, 213, 120), at(button("Rời khỏi", "plain", () => this.close()), 104, places.leave));
    box.classList.add("npc-box");
    return box;
  }
  /** Closes the window first: the answer of the server may open the next one. */
  private async run(act: () => Promise<unknown>, done = ""): Promise<void> {
    this.close();
    try {
      await act();
      if (done) this.tell(done);
    } catch (error) { this.tell(wordsOf(error)); }
  }
  private async show(build: () => Promise<HTMLElement>): Promise<void> {
    const turn = ++this.turn;
    try {
      const box = await build();
      if (turn !== this.turn) return;
      this.close();
      this.box = box;
      showWindow(this.ui, box);
    } catch (error) { this.tell(wordsOf(error)); }
  }
}
const healthOf = (one: Dict, numbers: Dict): Health => ({ level: numberOf(one, "level"), hp: numberOf(numbers, "currentHp"), mostHp: numberOf(numbers, "finalHp"), mp: numberOf(numbers, "currentMp"), mostMp: numberOf(numbers, "finalMp") });
