/** The quest window in the places of the original: the quests one has, those one can take, and the rounds. */
import "./questPanel.css";
import { numberOf } from "../game/hero.ts";
import { grouped, Kind, MOST_QUESTS, openGroups, type Leaf } from "../game/questBook.ts";
import { EQUIPMENT, placeLines, questColour, type Line } from "../game/questWords.ts";
import { nearest, Step, type Progress } from "../game/quests.ts";
import type { Session } from "../game/session.ts";
import { QuestState } from "../game/talk.ts";
import { landingFor } from "../game/world.ts";
import type { Goal, Scene } from "../world/scene.ts";
import { askBox, attempt } from "./ask.ts";
import { loopRow, openQuests, questRow, roads, type QuestRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { box, inRow, line, press, tabsAt, type Spot } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow, type Size } from "./original.ts";
import { QuestGuide } from "./questGuide.ts";
import { aboutQuest, stockOf, type AboutPlaces } from "./questOffer.ts";
import { QuestRounds, type RoundPlaces } from "./questRounds.ts";
import { QuestTree } from "./questTree.ts";
import { isUpright, tabRow } from "./tables.ts";

interface Shape { readonly size: Size; readonly well: Spot; readonly tree: Spot; readonly buttons: Spot; readonly count: Spot; readonly tabs: readonly [left: number, top: number]; readonly guide: Spot; readonly follow: Spot; readonly about: AboutPlaces; readonly rounds: RoundPlaces }
const TABS = [65, 80, 65];
const [OPEN_PAGE, ROUND_PAGE] = [1, 2];
const WIDE: Shape = {
  size: { width: 500, height: 396 }, well: [15, 60, 470, 321], tree: [23, 68, 152, 273], buttons: [25, 344, 149, 29], count: [175, 260, 40, 18], tabs: [25, 40], guide: [404, 40, 76, 22], follow: [388, 76, 86, 22],
  about: { about: [244, 68, 233, 215], labels: 176, rows: [291, 314, 345], fields: [249, 0, 228, 18], gifts: [245, 285, 324, 364, 403, 443] },
  rounds: { tree: [23, 68, 152, 273], about: [178, 68, 299, 305], buttons: [15, 344, 149, 29] },
};
/** On an upright phone the list stands above what is told about a quest. */
const UPRIGHT: Shape = {
  size: { width: 330, height: 560 }, well: [8, 60, 314, 488], tree: [16, 68, 298, 140], buttons: [90, 212, 149, 29], count: [16, 216, 40, 18], tabs: [14, 40], guide: [240, 40, 76, 22], follow: [226, 252, 86, 22],
  about: { about: [82, 244, 233, 206], labels: 14, rows: [458, 481, 512], fields: [82, 0, 233, 18], gifts: [82, 121, 160, 199, 238, 277] },
  rounds: { tree: [16, 68, 298, 140], about: [16, 246, 298, 294], buttons: [90, 212, 149, 29] },
};
const BLUE = "#1deefb";

export class QuestPanel {
  private box: HTMLElement | undefined;
  private shape: Shape = WIDE;
  private readonly guide: QuestGuide;
  private readonly taken = new QuestTree("Nhiệm vụ đã nhận", (leaf) => void this.tellTaken(leaf).catch(this.failed));
  private readonly open = new QuestTree("Nhiệm vụ có thể nhận", (leaf) => void this.tellOpen(leaf).catch(this.failed));
  private readonly pages = { taken: make("div", "quest-page"), open: make("div", "quest-page") };
  private rounds: QuestRounds | undefined;
  private guideTick: HTMLElement | undefined;
  private turn = 0;

  constructor(private readonly session: Session, private readonly scene: Scene, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly travel: (goal: Goal) => Promise<void>) {
    const guide = new QuestGuide(ui, session, (quest) => void this.walk(quest), () => this.toggle(), () => this.drawGuideTick());
    session.onQuests = () => { guide.draw(); if (this.box) void this.draw().catch(this.failed); };
    this.guide = guide;
  }

  toggle(): void {
    if (this.box) return this.close();
    const shape = isUpright() ? UPRIGHT : WIDE;
    this.shape = shape;
    this.rounds = new QuestRounds(this.session, this.ui, shape.rounds, this.go, this.tell);
    const pages = [this.pages.taken, this.pages.open, this.rounds.view];
    const show = (chosen: number): void => {
      pages.forEach((page, index) => { page.hidden = index !== chosen; });
      if (chosen === OPEN_PAGE) void this.drawOpen().catch(this.failed);
      if (chosen === ROUND_PAGE) void this.rounds?.open().catch(this.failed);
    };
    const heads = tabRow("Nhiệm vụ", [{ name: "Đã nhận" }, { name: "Có thể nhận" }, { name: "Liên hoàn" }], show);
    show(0);
    this.box = originalWindow("Nhiệm vụ", shape.size, () => this.close(), at(make("div", "well"), ...shape.well), tabsAt(heads, ...shape.tabs, TABS), ...pages);
    this.box.classList.add("quests", "offer");
    this.drawGuideTick();
    showWindow(this.ui, this.box);
    void this.draw().catch(this.failed);
    /** The count of things in the bag changes without a message, so it is asked for again. */
    this.session.loadQuests().catch(this.failed);
  }
  close(): void {
    this.turn += 1;
    dropWindow(this.box);
    this.box = undefined;
    this.rounds = undefined;
  }
  private readonly failed = (error: unknown): void => this.tell(wordsOf(error));
  private readonly go = (goal: Goal): void => { this.travel(goal).catch(this.failed); };

  private drawGuideTick(): void {
    this.guideTick?.remove();
    if (!this.box) return;
    this.guideTick = box("Nhiệm vụ", this.shape.guide, this.guide.isShown, () => { this.guide.show(!this.guide.isShown); });
    this.guideTick.style.color = BLUE;
    this.box.append(this.guideTick);
  }
  private async draw(): Promise<void> {
    void this.rounds?.draw().catch(this.failed);
    const all = [...this.session.quests.values()];
    const rows = await Promise.all(all.map(({ id }) => questRow(id)));
    if (!this.box) return;
    this.taken.show(grouped(all.map((quest, index) => {
      const facts = rows[index]?.[8];
      return { id: quest.id, type: facts?.type ?? 0, name: facts?.type === Kind.loop ? `${facts.kind}${quest.name}` : quest.name, color: questColour(quest, rows[index]), state: quest.state };
    })));
  }
  private async drawOpen(): Promise<void> {
    const { session } = this;
    const stock = stockOf(session);
    const all = await openQuests();
    this.open.show(openGroups(all, { self: session.self, taken: new Set(session.quests.keys()), done: session.done, count: (table, id) => stock.things(id, table === EQUIPMENT) }));
  }
  private async tellTaken(leaf: Leaf | undefined): Promise<void> {
    const { shape, session } = this;
    const quest = leaf && session.quests.get(leaf.id);
    const [parts, row] = quest ? await Promise.all([this.about(quest.id, quest.name, quest.state, quest), questRow(quest.id)]) : [[], undefined];
    if (!parts) return;
    const buttons = make("div");
    const finish = quest?.state === QuestState.done && quest.npc <= 0 ? [press("Xong", [0, 0, 52, 23], "plain", () => void attempt(session, this.tell, session.finishQuest(quest.id, quest.npc), "Chưa trả được nhiệm vụ này."))] : [];
    const drop = press("Bỏ", [0, 0, 52, 23], "plain", () => { if (quest) this.drop(quest, row); });
    drop.disabled = !quest || row?.[8]?.type === Kind.firstSteps;
    inRow(buttons, shape.buttons[2], [...finish, drop]);
    const follow = quest ? [this.followTick(quest)] : [];
    this.pages.taken.classList.toggle("followed", quest !== undefined);
    this.pages.taken.replaceChildren(at(this.taken.view, ...shape.tree), ...this.frame(parts), ...follow, line(`${session.quests.size}/${MOST_QUESTS}`, shape.count), at(buttons, ...shape.buttons));
  }
  private async tellOpen(leaf: Leaf | undefined): Promise<void> {
    const parts = leaf ? await this.about(leaf.id, leaf.name, QuestState.open, undefined) : [];
    if (!parts) return;
    const [left, top, width] = this.shape.buttons;
    this.pages.open.replaceChildren(at(this.open.view, ...this.shape.tree), ...this.frame(parts), press("Làm mới", [left + (width - 57) / 2, top + 5, 57, 23], "pay", () => void this.drawOpen().catch(this.failed)));
  }
  /** Without a quest only the empty box stands there. */
  private frame(parts: readonly HTMLElement[]): readonly HTMLElement[] {
    if (parts.length > 0) return parts;
    const { about, labels, rows: [money, exp, gifts], fields: [left, , , tall] } = this.shape.about;
    return [at(make("div", "thin about"), ...about), ...([["Mô tả nvụ", about[1] + 2], ["Tiền", money], ["Exp", exp], ["Quà", gifts]] as const).map(([words, top]) => at(make("span", "asks", words), labels, top, 65)), ...([["coin", money], ["coin exp", exp]] as const).map(([coin, top]) => at(make("div", "sum", make("i", coin), "0"), left - 5, top + 1, 100, tall)), ...this.shape.about.gifts.map((x) => at(make("div", "slot"), x, gifts - 7))];
  }
  private async about(id: number, name: string, state: number, progress: Progress | undefined): Promise<readonly HTMLElement[] | undefined> {
    const turn = ++this.turn;
    const { session } = this;
    const row = await questRow(id);
    if (!row) throw new Error(`Chưa có lời của nhiệm vụ ${name}.`);
    const loop = row[8]?.loop;
    const loopIs = loop === undefined ? undefined : await loopRow(loop);
    const { parts } = await aboutQuest({
      name: progress?.name ?? name, state, row, progress, stock: stockOf(session), job: numberOf(session.self, "classId"), places: progress ? await this.placesOf(progress, row) : [], go: this.go,
      round: loop !== undefined && loopIs && session.loops.has(loop) ? { name: loopIs[0], done: session.loops.get(loop)!, most: loopIs[1] } : undefined,
    }, this.shape.about);
    return turn === this.turn ? parts : undefined;
  }
  private followTick(quest: Progress): HTMLElement {
    const element = box("Hướng dẫn", this.shape.follow, this.guide.follows(quest.id), () => {
      this.guide.follow(quest.id, !this.guide.follows(quest.id));
      element.ariaPressed = String(this.guide.follows(quest.id));
    });
    element.style.color = BLUE;
    return element;
  }
  private drop(quest: Progress, row: QuestRow | undefined): void {
    askBox(this.ui, "Bỏ nhiệm vụ", `Xác nhận từ bỏ nhiệm vụ: ${row?.[8]?.kind ?? ""}${quest.name}?`, "Đồng ý", () => void attempt(this.session, this.tell, this.session.dropQuest(quest.id), "Chưa bỏ được nhiệm vụ này."));
  }
  private async walk(quest: Progress): Promise<void> {
    try {
      const goal = (await this.huntOf(quest))?.goal ?? spotOf(quest);
      if (!goal) return this.tell("Chưa biết đường đến nơi làm nhiệm vụ này.");
      await this.travel(goal);
    } catch (error) { this.failed(error); }
  }
  private async placesOf(quest: Progress, row: QuestRow): Promise<readonly Line[]> {
    const { names } = await roads();
    const hunt = await this.huntOf(quest);
    if (hunt) return placeLines([names[hunt.goal.map] ?? "", hunt.goal.map], hunt.name);
    return quest.spot ? placeLines([names[quest.spot.map] ?? row[8]?.to?.[1] ?? "", quest.spot.map], quest.npcName, [quest.spot.x, quest.spot.y]) : [];
  }
  /** Monsters still to beat come first, otherwise the way leads to the NPC. */
  private async huntOf(quest: Progress): Promise<{ readonly name: string; readonly goal: Goal } | undefined> {
    const hunt = quest.steps.find(({ kind, done, need }) => kind === Step.kill && done < need);
    if (!hunt || quest.state === QuestState.done) return undefined;
    const { ways, hunts } = await roads();
    const maps = hunts[hunt.target] ?? [];
    const map = nearest(ways, this.scene.mapId, maps) ?? maps.find((one) => landingFor(ways, one) !== undefined);
    const name = (await questRow(quest.id))?.[6].find(([, , , , id]) => id === hunt.target)?.[0] ?? "quái";
    return map === undefined ? undefined : { name, goal: { map, words: `Đi lại quanh đây để gặp ${name}.` } };
  }
}
const spotOf = ({ spot, npc }: Progress): Goal | undefined => spot && { map: spot.map, at: [spot.x, spot.y], npc: `npc${npc}` };
