/** The page "Liên hoàn" of the quest window: the rounds one is in and those that can be taken. */
import { numberOf } from "../game/hero.ts";
import { Kind, questOf, rounds, waits, type LoopRow, type Round } from "../game/questBook.ts";
import { person, type Piece } from "../game/questWords.ts";
import type { Session } from "../game/session.ts";
import { QuestState } from "../game/talk.ts";
import type { Goal } from "../world/scene.ts";
import { askBox, attempt } from "./ask.ts";
import { loopRows, questRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { fill, inRow, line, press, type Spot } from "./exact.ts";
import { at } from "./original.ts";
import { lineOf } from "./questOffer.ts";
import { roundLines } from "./questTree.ts";

export interface RoundPlaces { readonly tree: Spot; readonly about: Spot; readonly buttons: Spot }
const [DROP_WAIT, REPAIR_WAIT] = [5000, 15000];
const NAME_ROW = 18;
const RIM = 8;

export class QuestRounds {
  readonly view = make("div", "quest-page");
  private readonly list = make("nav", "quest-tree scroll");
  private readonly name: HTMLElement;
  private readonly words = make("div", "scroll");
  private readonly buttons = make("div");
  private readonly wide: number;
  private readonly row: number;
  private chosen = 0;
  private lag = 0;
  private turn = 0;
  /** A button that was pressed rests for a while. */
  private readonly rests = new Map<string, number>();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, { tree, about: [left, top, width, height], buttons }: RoundPlaces, private readonly go: (goal: Goal) => void, private readonly tell: (words: string) => void) {
    this.list.ariaLabel = "Nhiệm vụ liên hoàn";
    this.wide = width - 2 * RIM;
    this.row = buttons[2];
    this.name = line("", [RIM, RIM, this.wide, NAME_ROW]);
    this.view.append(at(this.list, ...tree), at(make("div", "well quest-round", this.name, at(this.words, RIM, RIM + NAME_ROW + 1, this.wide, height - 2 * RIM - NAME_ROW)), left, top, width, height), at(this.buttons, ...buttons));
  }
  async open(): Promise<void> {
    try { this.lag = (await this.session.clock()).lag; } catch (error) { console.warn(wordsOf(error)); }
    await this.draw();
  }
  async draw(): Promise<void> {
    const turn = ++this.turn;
    const rows = await loopRows();
    if (turn !== this.turn) return;
    const all = rounds(rows, this.session.loops, numberOf(this.session.self, "level"));
    const one = all.find(({ id }) => id === this.chosen);
    this.chosen = one?.id ?? 0;
    this.list.replaceChildren(...roundLines(all.map(({ id, name, isTaken }) => ({ id, name, color: 0, state: isTaken ? QuestState.taken : QuestState.open })), this.chosen, (id) => { this.chosen = id; void this.draw(); }));
    if (one) return this.tellAbout(one, rows[one.id]!, turn);
    this.words.replaceChildren();
    this.buttons.replaceChildren();
    fill(this.name, "", this.wide);
  }
  private async tellAbout({ id, isTaken }: Round, [name, count, info, , , refresh, giver]: LoopRow, turn: number): Promise<void> {
    const { quests, loops, loopTimes } = this.session;
    const numbers = await Promise.all([...quests.keys()].map(async (quest) => { const facts = (await questRow(quest))?.[8]; return [quest, facts?.type === Kind.loop ? facts.loop : undefined] as const; }));
    const now = isTaken ? questOf(id, quests.values(), (quest) => new Map(numbers).get(quest)) : undefined;
    const more: readonly (readonly Piece[])[] = isTaken
      ? [[{ words: "Số vòng: " }, { words: `${(loops.get(id) ?? 0) + 1}/${count}`, colour: "red" }], ...(now ? [[{ words: "Nhiệm vụ hiện tại: " }, { words: `[${now.name}]`, colour: "person" } as const]] : [])]
      : giver ? [[{ words: "Nhiệm vụ" }, ...person(giver)]] : [];
    const lines = await Promise.all(more.map((pieces) => lineOf(pieces, this.go)));
    if (turn !== this.turn) return;
    fill(this.name, `${name}(Thời gian chờ để nhận lần tiếp theo: ${waits(loopTimes.get(id), refresh, Date.now() + this.lag)} phút)`, this.wide);
    this.words.replaceChildren(make("p", "", ...coloured(info)), ...lines);
    inRow(this.buttons, this.row, isTaken ? [this.button("Bỏ", `drop${id}`, DROP_WAIT, () => this.drop(id)), ...(now ? [] : [this.button("Phục hồi", `repair${id}`, REPAIR_WAIT, () => { this.session.repairLoop(id); void this.draw(); })])] : []);
  }
  private button(words: string, key: string, rest: number, done: () => void): HTMLElement {
    const element = press(words, [0, 0, 52, 23], "plain", () => { this.rests.set(key, Date.now() + rest); element.disabled = true; done(); });
    element.disabled = (this.rests.get(key) ?? 0) > Date.now();
    return element;
  }
  private drop(id: number): void {
    askBox(this.ui, "Bỏ nhiệm vụ", "Xác nhận xóa nhiệm vụ vòng này?", "Đồng ý", () => void attempt(this.session, this.tell, this.session.dropLoop(id), "Không thể xóa vòng vừa nhận!"));
  }
}
/** The rules of a round carry colours in the markup of the original. */
function coloured(info: string): readonly Node[] {
  return info.split(/(<font color="[^"]*">.*?<\/font>)/gs).filter(Boolean).map((part) => {
    const [, color, words] = /^<font color="([^"]*)">(.*)<\/font>$/s.exec(part) ?? [];
    if (!color) return document.createTextNode(part.replace(/<[^>]+>/g, ""));
    const piece = make("span", "", words!);
    piece.style.color = color;
    return piece;
  });
}
