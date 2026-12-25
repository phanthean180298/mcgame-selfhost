/** The window of a talk with an NPC: its words, its quests, its services and its menus. */
import "./talk.css";
import { QuestState, type Menu, type QuestLine, type Talk } from "../game/talk.ts";
import type { Session, TalkEvents } from "../game/session.ts";
import { npcRow, number, part, questRow, rewards, thing, type Service } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, panel } from "./frame.ts";

const HEAL = 8;
const TRAVEL = 9;
const TUTOR = 16;
const SERVICES: Readonly<Record<number, string>> = { 2: "Cửa hàng", 5: "Đấu giá", 7: "Rương" };
const HEALINGS = ["Hồi phục nhân vật", "Hồi phục pet", "Hồi phục cả hai"];
const KILL = 2;
const MARKS: Readonly<Record<number, readonly [string, string]>> = { [QuestState.done]: ["?", "Trả"], [QuestState.open]: ["!", "Nhận"], [QuestState.taken]: ["…", "Đang làm"] };

/** Few players read the story, so only its first lines show. A press shows the rest. */
function story(words: string): HTMLElement {
  const text = make("button", "story", words);
  text.type = "button";
  text.ariaExpanded = "false";
  text.addEventListener("click", () => { text.ariaExpanded = String(text.ariaExpanded !== "true"); });
  return text;
}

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

  private services({ npc, type }: Talk, ways: readonly Service[]): readonly HTMLElement[] {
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
      const [, info = "", start = "", complete = "", , , needs = []] = row ?? [];
      const { npc } = talk;
      const act = quest.state === QuestState.done ? button("Trả nhiệm vụ", "main", () => void this.run(() => this.session.finishQuest(quest.id, npc), `Đã trả nhiệm vụ ${quest.name}.`))
        : quest.state === QuestState.open ? button("Nhận nhiệm vụ", "main", () => void this.run(() => this.session.takeQuest(quest.id, npc), `Đã nhận nhiệm vụ ${quest.name}.`)) : undefined;
      return {
        words: quest.state === QuestState.done ? complete : start || info,
        lines: [
          ...(info && quest.state !== QuestState.done ? [part("Việc cần làm", make("p", "", info))] : []),
          ...(needs.length > 0 ? [part("Cần có", ...needs.map((need) => thing(need, need[3] === KILL ? "Đánh bại " : "")))] : []),
          ...(row ? rewards(row) : []),
          make("div", "row deeds", button("Quay lại", "plain", () => this.open(talk)), ...(act ? [act] : [])),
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
      const box = panel(title || "Trò chuyện", () => this.close(), make("div", "talk-words", ...(icon ? [face] : []), story(words || "Ngươi cần gì?")), make("div", "talk-lines", ...lines));
      box.classList.add("talk");
      this.box = box;
      this.ui.append(box);
      (box.querySelector<HTMLElement>(".talk-lines button") ?? box.querySelector<HTMLElement>(".close"))?.focus({ preventScroll: true });
    } catch (error) { this.tell(wordsOf(error)); }
  }
  close(): void {
    this.turn += 1;
    this.box?.remove();
    this.box = undefined;
  }
}
