/** What folds out at the left of the Secret Realm in the places of the original: two ranks, the friends to call, and what holds the walker. */
import type { RankRow, RealmData, SecretRealm } from "../game/secretRealm.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { lines, press, tabsAt } from "./exact.ts";
import { Grid, type Head } from "./grid.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";
import { tabRow } from "./tables.ts";

const PLACE = [18, 65, 262, 280] as const;
const [WAIT, CALL_AGAIN, GOLD] = [300_000, 60_000, "#ffff00"];
const RANK: Head = ["Hạng", 50];
const [WOUND, WOUNDED, HELD] = [1, "Chiến bại, trị thương tại chỗ 2p, có thể dùng\nVàng để giải trừ các buff", "Trúng phải buff bất động trong 5 phút, có thể cầu cứu bạn bè giúp đỡ hoặc dùng vàng để giải trừ"];

export class RealmSide {
  readonly view = make("section", "original realm-side");
  private readonly held = make("div");
  private readonly again: HTMLButtonElement;
  private readonly badges: RealmData["holds"];
  private readonly calls = new Map<number, number>();
  private readonly grids = [
    new Grid("Xếp hạng điểm", PLACE, [RANK, ["Tên", 104], ["Điểm", 104]]),
    new Grid("Xếp hạng Tốc", PLACE, [RANK, ["Tên", 104], ["Th.gian(giây)", 104]]),
    new Grid("Cầu viện", PLACE, [["Bạn bè", 192], ["Thao tác", 66]]),
  ];
  constructor(private readonly realm: SecretRealm, { words, holds }: RealmData, private readonly tell: (words: string) => void) {
    const tabs = tabRow(words[0]!, words.slice(12, 15).map((name) => ({ name })), (index) => this.choose(index));
    this.again = hint(press("Làm mới XP", [224, 34, 70, 21], "plain", () => this.refresh()), "Làm mới cách 5p/lần");
    this.view.append(tabsAt(tabs, 10, 38, [60, 60, 60]), this.again, at(make("div", "well"), 10, 57, 276, 296), ...this.grids.map(({ element }) => element), this.held);
    this.badges = holds;
    this.choose(0);
  }
  private choose(index: number): void { this.grids.forEach(({ element }, one) => { element.hidden = one !== index; }); }
  /** The friends are asked for each time, the ranks at the first time and with the button. */
  open(): void {
    this.realm.readFriends();
    if (this.realm.scores.length === 0) this.realm.readRanks();
  }
  private refresh(): void {
    this.realm.readRanks();
    this.again.disabled = true;
    setTimeout(() => { this.again.disabled = false; }, WAIT);
  }
  draw(): void {
    const { realm } = this;
    const rows = (all: readonly RankRow[], words: (value: number) => string): Parameters<Grid["fill"]>[0] => all.map(({ rank, name, value }) => ({ id: `${rank}`, cells: [String(rank), name, words(value)] }));
    this.grids[0]!.fill(rows(realm.scores, (value) => number.format(value)));
    this.grids[1]!.fill(rows(realm.speeds, String));
    this.grids[2]!.fill(realm.friends.map(({ id, name }) => ({ id: String(id), cells: [name, this.caller(id)] })));
    const hold = realm.walk?.hold ?? 0;
    const badge = this.badges[hold];
    this.held.replaceChildren(...(hold === 0 ? [] : [...(badge ? [at(Object.assign(make("img"), { src: `/art/icons/${badge}`, alt: "" }), 10, 361, 32, 32)] : []),
      lines(hold === WOUND ? WOUNDED : HELD, [72, 363, 214, 63], GOLD), press("Mở khóa vàng", [120, 432, 96, 22], "plain", () => realm.askRescue())]));
  }
  private caller(id: number): HTMLElement {
    const button = press("Cầu viện", [0, 0, 60, 19], "plain", () => this.call(id));
    button.style.position = "static";
    return button;
  }
  private call(id: number): void {
    if (Date.now() - (this.calls.get(id) ?? 0) < CALL_AGAIN) return this.tell("Bạn đã cầu cứu bạn bè, vài giây sau hãy thử lại");
    if (!this.realm.walk?.hold) return this.tell("Không dính buff, không cần giải cứu");
    this.calls.set(id, Date.now());
    this.realm.callFriend(id);
  }
}
