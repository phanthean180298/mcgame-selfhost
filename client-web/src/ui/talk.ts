/** The window of a talk with an NPC: its words, its quests, its services and its menus. */
import "./talk.css";
import { QuestState, type Menu, type QuestLine, type Talk } from "../game/talk.ts";
import type { Session, TalkEvents } from "../game/session.ts";
import { make, wordsOf } from "./dom.ts";
import { button, panel } from "./frame.ts";

type Way = readonly [choice: number, name: string, cost: number];
type NpcRow = readonly [icon: string, words: string, ways: readonly Way[]];
type Thing = readonly [name: string, count: number, icon: string, kind: number];
type QuestRow = readonly [name: string, info: string, start: string, complete: string, exp: number, money: number, needs: readonly Thing[], gifts: readonly Thing[]];

const HEAL = 8;
const TRAVEL = 9;
const TUTOR = 16;
const SERVICES: Readonly<Record<number, string>> = { 2: "Cửa hàng", 5: "Đấu giá", 7: "Rương" };
const HEALINGS = ["Hồi phục nhân vật", "Hồi phục pet", "Hồi phục cả hai"];
const KILL = 2;
const MARKS: Readonly<Record<number, readonly [string, string]>> = { [QuestState.done]: ["?", "Trả"], [QuestState.open]: ["!", "Nhận"], [QuestState.taken]: ["…", "Đang làm"] };
const number = new Intl.NumberFormat("vi-VN");

const files = new Map<string, Promise<Readonly<Record<string, unknown>>>>();
/** Every data file is read once. A failed one is asked for again next time. */
function read(name: string): Promise<Readonly<Record<string, unknown>>> {
  const known = files.get(name);
  if (known) return known;
  const asked = fetch(`/art/data/${name}.json`).then((answer) => {
    if (!answer.ok) throw new Error("Chưa có dữ liệu của cuộc nói chuyện này.");
    return answer.json() as Promise<Readonly<Record<string, unknown>>>;
  });
  asked.catch(() => files.delete(name));
  files.set(name, asked);
  return asked;
}
const npcRow = async (id: number): Promise<NpcRow> => ((await read("npcs"))[id] as NpcRow | undefined) ?? ["", "", []];
const questRow = async (id: number): Promise<QuestRow | undefined> => (await read(`quests/${Math.floor(id / 100)}`))[id] as QuestRow | undefined;

export class Conversation implements TalkEvents {
  private box: HTMLElement | undefined;
  /** Grows with every window, so a slow answer never opens over a newer one. */
  private turn = 0;

  constructor(private readonly session: Session, private readonly ui: HTMLElement, readonly tell: (words: string) => void) {}

  open(talk: Talk): void {
    void this.show(talk.npc, talk.name, async () => {
      const [, words, ways] = await npcRow(talk.npc);
      return { words, lines: [...talk.quests.map((quest) => this.questLine(talk, quest)), ...this.services(talk, ways)] };
    });
  }
  menu({ npc, name, words, choices }: Menu): void {
    void this.show(npc, name, async () => ({ words, lines: choices.map(({ label, func }) => this.line(label, () => this.session.choose(func))) }));
  }
  say(npc: number, words: string): void {
    void this.show(npc, "", async () => ({ words, lines: [] }));
  }
  missing(name: string): void {
    this.close();
    this.tell(`${name} chưa có trong bản mới.`);
  }

  private services({ npc, type }: Talk, ways: readonly Way[]): readonly HTMLElement[] {
    if (type === HEAL) return HEALINGS.map((label, index) => this.line(label, () => this.session.service(npc, index + 1), "Phí tính theo HP và MP còn thiếu"));
    if (type === TRAVEL) return ways.map(([choice, name, cost]) => this.line(`Đến ${name}`, () => this.session.service(npc, choice), `${number.format(cost)} tiền`));
    if (type === TUTOR) return [this.line("Bái sư", () => this.session.service(npc, 1))];
    const service = SERVICES[type];
    return service ? [this.line(service, () => this.session.openService(npc))] : [];
  }
  private questLine(talk: Talk, quest: QuestLine): HTMLElement {
    const [mark, words] = MARKS[quest.state]!;
    const line = this.line(quest.name, () => this.quest(talk, quest), words);
    line.dataset.state = String(quest.state);
    line.prepend(make("b", "", mark));
    return line;
  }
  private async quest(talk: Talk, quest: QuestLine): Promise<void> {
    await this.show(talk.npc, quest.name, async () => {
      const row = await questRow(quest.id);
      const [, info = "", start = "", complete = "", exp = 0, money = 0, needs = [], gifts = []] = row ?? [];
      const rewards = [exp > 0 && `${number.format(exp)} kinh nghiệm`, money > 0 && `${number.format(money)} tiền`].filter((one) => typeof one === "string");
      const { npc } = talk;
      const act = quest.state === QuestState.done ? button("Trả nhiệm vụ", "main", () => void this.run(() => this.session.finishQuest(quest.id, npc), `Đã trả nhiệm vụ ${quest.name}.`))
        : quest.state === QuestState.open ? button("Nhận nhiệm vụ", "main", () => void this.run(() => this.session.takeQuest(quest.id, npc), `Đã nhận nhiệm vụ ${quest.name}.`)) : undefined;
      return {
        words: quest.state === QuestState.done ? complete : start || info,
        lines: [
          ...(info && quest.state !== QuestState.done ? [part("Việc cần làm", make("p", "", info))] : []),
          ...(needs.length > 0 ? [part("Cần có", ...needs.map((need) => thing(need, need[3] === KILL ? "Đánh bại " : "")))] : []),
          ...(rewards.length + gifts.length > 0 ? [part("Phần thưởng", ...rewards.map((words) => make("p", "", words)), ...gifts.map((gift) => thing(gift, "")))] : []),
          make("div", "row", button("Quay lại", "plain", () => this.open(talk)), ...(act ? [act] : [])),
        ],
      };
    });
  }

  private line(label: string, press: () => Promise<unknown>, note = ""): HTMLElement {
    const line = make("button", "talk-line", make("span", "", label), ...(note ? [make("small", "", note)] : []));
    line.type = "button";
    line.addEventListener("click", () => void this.run(press));
    return line;
  }
  /** Closes the window first: the answer of the server may open the next one. */
  private async run(act: () => Promise<unknown>, done = ""): Promise<void> {
    this.close();
    try {
      await act();
      if (done) this.tell(done);
    } catch (error) { this.tell(wordsOf(error)); }
  }
  private async show(npc: number, title: string, fill: () => Promise<{ readonly words: string; readonly lines: readonly Node[] }>): Promise<void> {
    const turn = ++this.turn;
    try {
      const [[icon], { words, lines }] = await Promise.all([npcRow(npc), fill()]);
      if (turn !== this.turn) return;
      this.close();
      const face = make("img");
      Object.assign(face, { src: `/art/icons/${icon}`, alt: "", width: 64, height: 64 });
      const box = panel(title || "Trò chuyện", () => this.close(), make("div", "talk-words", ...(icon ? [face] : []), make("p", "", words || "Ngươi cần gì?")), make("div", "talk-lines", ...lines));
      box.classList.add("talk");
      this.box = box;
      this.ui.append(box);
      (box.querySelector<HTMLElement>(".talk-lines button") ?? box.querySelector<HTMLElement>(".close"))?.focus({ preventScroll: true });
    } catch (error) { this.tell(wordsOf(error)); }
  }
  private close(): void {
    this.turn += 1;
    this.box?.remove();
    this.box = undefined;
  }
}
const part = (title: string, ...inside: readonly Node[]): HTMLElement => make("section", "well", make("h3", "", title), ...inside);
function thing([name, count, icon]: Thing, before: string): HTMLElement {
  const picture = make("img");
  Object.assign(picture, { src: `/art/icons/${icon}`, alt: "", width: 32, height: 32 });
  return make("p", "thing", ...(icon ? [picture] : []), `${before}${name}${count > 1 ? ` x${count}` : ""}`);
}
