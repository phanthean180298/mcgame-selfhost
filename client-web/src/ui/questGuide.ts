/** The list of quests beside the right menu of the original: what is still missing, and a press walks there. */
import "./questGuide.css";
import { needColour, questColour } from "../game/questWords.ts";
import { sorted, Step, type Progress } from "../game/quests.ts";
import type { Session } from "../game/session.ts";
import { QuestState } from "../game/talk.ts";
import { questRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";

/** The original shows five and leaves the others to the quest window. */
const MOST = 5;

export class QuestGuide {
  private readonly list = make("div", "guide-list");
  private readonly box: HTMLElement;
  private turn = 0;

  constructor(ui: HTMLElement, private readonly session: Session, private readonly go: (quest: Progress) => void, open: () => void) {
    const [title, fold, close] = [make("button", "guide-title", "Nhiệm vụ"), make("button", "guide-fold"), make("button", "guide-close")];
    const box = make("aside", "quest-guide", fold, title, close, this.list);
    for (const button of [title, fold, close]) button.type = "button";
    title.addEventListener("click", open);
    fold.ariaLabel = "Thu gọn hoặc mở danh sách nhiệm vụ";
    fold.addEventListener("click", () => { this.list.hidden = !this.list.hidden; box.classList.toggle("folded", this.list.hidden); });
    close.ariaLabel = "Đóng danh sách nhiệm vụ";
    close.addEventListener("click", () => { box.hidden = true; });
    box.ariaLabel = "Nhiệm vụ đang theo dõi";
    this.box = box;
    ui.append(box);
    this.draw();
  }
  draw(): void { void this.redraw().catch((error: unknown) => console.warn(wordsOf(error))); }
  /** Opens the list again after it was closed. */
  show(): void { this.box.hidden = false; }

  private async redraw(): Promise<void> {
    const turn = ++this.turn;
    const all = await Promise.all(sorted(this.session.quests.values()).slice(0, MOST).map(async (quest) => ({ quest, row: await questRow(quest.id) })));
    if (turn !== this.turn) return;
    this.list.replaceChildren(...all.map(({ quest, row }) => {
      const steps = quest.steps.map(({ kind, target, done, need }) => {
        const asked = row?.[6].find(([, , , , id]) => id === target);
        const name = make("span", kind === Step.kill ? "foe" : "", asked?.[0] ?? "Mục tiêu");
        if (kind !== Step.kill) name.dataset.colour = String(asked ? needColour(asked) : 0);
        return make("span", "guide-step", " • ", name, done >= need ? " (Hoàn thành)" : ` (${done}/${need})`);
      });
      const ready = quest.state === QuestState.done || quest.steps.every(({ done, need }) => done >= need);
      const title = make("b", "", quest.name);
      title.dataset.colour = String(questColour(quest, row));
      const line = make("button", "guide-quest", title, ...steps, ...(ready && quest.npcName ? [make("span", "guide-step", " • Tìm ", make("span", "person", `[${quest.npcName}]`))] : []));
      line.type = "button";
      line.addEventListener("click", () => this.go(quest));
      return line;
    }));
  }
}
