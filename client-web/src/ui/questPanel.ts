/** The quest window: what is in progress, what is still missing, and a button that walks there. */
import "./questPanel.css";
import { questColour } from "../game/questWords.ts";
import { nearest, sorted, Step, type Progress, type QuestStep } from "../game/quests.ts";
import type { Session } from "../game/session.ts";
import { QuestState } from "../game/talk.ts";
import { landingFor } from "../game/world.ts";
import type { Goal, Scene } from "../world/scene.ts";
import { part, questRow, rewards, roads, thing, type Thing } from "./data.ts";
import { bringUp } from "./layers.ts";
import { make, wordsOf } from "./dom.ts";
import { button, panel } from "./frame.ts";
import { QuestGuide } from "./questGuide.ts";
import { timesOf } from "./questOffer.ts";
import { twice } from "./twice.ts";

const BEFORE: Readonly<Record<number, string>> = { [Step.kill]: "Đánh bại ", [Step.pet]: "Giao pet " };

export class QuestPanel {
  private box: HTMLElement | undefined;
  private readonly list = make("nav", "quest-list");
  private readonly about = make("div", "quest-about");
  private readonly guide: QuestGuide;
  private chosen = 0;
  private turn = 0;

  constructor(private readonly session: Session, private readonly scene: Scene, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly travel: (goal: Goal) => Promise<void>) {
    this.list.ariaLabel = "Nhiệm vụ đang làm";
    const guide = new QuestGuide(ui, session, (quest) => void this.go(quest), () => this.toggle());
    session.onQuests = () => { guide.draw(); if (this.box) this.draw(); };
    this.guide = guide;
  }

  toggle(): void {
    if (this.box) return this.close();
    this.box = panel("Nhiệm vụ", () => this.close(), make("div", "quest-body", this.list, this.about));
    this.box.classList.add("quests", "window");
    this.ui.append(this.box);
    this.guide.show();
    this.draw();
    bringUp(this.box);
    /** The count of things in the bag changes without a message, so it is asked for again. */
    this.session.loadQuests().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  close(): void {
    this.turn += 1;
    this.box?.remove();
    this.box = undefined;
  }

  private draw(): void {
    const all = sorted(this.session.quests.values());
    const one = all.find(({ id }) => id === this.chosen) ?? all[0];
    this.chosen = one?.id ?? 0;
    this.list.replaceChildren(...all.map((quest) => {
      const name = make("span", "", quest.name);
      questRow(quest.id).then((row) => { name.dataset.colour = String(questColour(quest, row)); }).catch((error: unknown) => console.warn(wordsOf(error)));
      const line = make("button", "quest-line", make("b", "", quest.state === QuestState.done ? "?" : "…"), name);
      line.type = "button";
      line.dataset.state = String(quest.state);
      line.ariaCurrent = String(quest === one);
      line.addEventListener("click", () => { this.chosen = quest.id; this.draw(); });
      return line;
    }));
    this.list.hidden = !one;
    if (one) void this.tellAbout(one).catch((error: unknown) => this.about.replaceChildren(make("p", "", wordsOf(error))));
    else this.about.replaceChildren(make("p", "", "Bạn chưa nhận nhiệm vụ nào. Người có dấu ! trên đầu đang chờ giao việc."));
  }
  private async tellAbout(quest: Progress): Promise<void> {
    const turn = ++this.turn;
    const row = await questRow(quest.id);
    if (turn !== this.turn) return;
    const done = quest.state === QuestState.done;
    const title = make("h3", "", quest.name);
    title.dataset.colour = String(questColour(quest, row));
    this.about.replaceChildren(
      make("div", "quest-words", title,
      make("p", "", row?.[1] ?? ""),
      ...(quest.steps.length > 0 ? [part("Tiến độ", ...quest.steps.map((step) => stepLine(step, row?.[6] ?? [])))] : []),
      ...(quest.npcName ? [make("p", "quest-npc", "Trả cho: ", make("span", "person", `[${quest.npcName}]`))] : []),
      ...(row ? rewards(row, timesOf(row, quest.color ?? 0)) : [])),
      make("div", "row", this.dropButton(quest), button(done ? "Đi trả" : "Đi làm", "main", () => void this.go(quest))),
    );
  }
  private dropButton(quest: Progress): HTMLElement {
    return twice("Bỏ nhiệm vụ", "Bỏ thật?", () => this.session.dropQuest(quest.id).then(() => this.tell(`Đã bỏ nhiệm vụ ${quest.name}.`)), (error) => this.tell(wordsOf(error)));
  }
  private async go(quest: Progress): Promise<void> {
    try {
      const goal = await this.goalOf(quest);
      if (!goal) return this.tell("Chưa biết đường đến nơi làm nhiệm vụ này.");
      this.close();
      await this.travel(goal);
    } catch (error) { this.tell(wordsOf(error)); }
  }
  /** Monsters still to beat come first, otherwise the way leads to the NPC. */
  private async goalOf(quest: Progress): Promise<Goal | undefined> {
    const hunt = quest.steps.find(({ kind, done, need }) => kind === Step.kill && done < need);
    if (hunt && quest.state !== QuestState.done) {
      const { ways, hunts } = await roads();
      const maps = hunts[hunt.target] ?? [];
      const map = nearest(ways, this.scene.mapId, maps) ?? maps.find((one) => landingFor(ways, one) !== undefined);
      const name = (await questRow(quest.id))?.[6].find(([, , , , id]) => id === hunt.target)?.[0];
      if (map !== undefined) return { map, words: `Đi lại quanh đây để gặp ${name ?? "quái"}.` };
    }
    return quest.spot && { map: quest.spot.map, at: [quest.spot.x, quest.spot.y], npc: `npc${quest.npc}` };
  }
}
function stepLine({ kind, target, done, need }: QuestStep, things: readonly Thing[]): HTMLElement {
  const row = things.find(([, , , , id]) => id === target) ?? ["Mục tiêu", need, "", 0, target] as const;
  const line = thing(row, BEFORE[kind] ?? "", ` ${done}/${need}`);
  line.classList.toggle("full", done >= need);
  return line;
}
