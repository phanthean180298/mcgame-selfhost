/** The automatic walk of the Secret Realm in the places of the original (SecretTreasureHuntAutoPlay). */
import type { SecretRealm } from "../game/secretRealm.ts";
import { make } from "./dom.ts";
import { line, lines, press, stepper } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const [SECOND, MINUTE, MOST, GOLD] = [1000, 60, 10_000, "#ffff00"];
const twoDigits = (value: number): string => String(value).padStart(2, "0");
export class RealmAuto {
  private box: HTMLElement | undefined;
  private throws = 1;
  private shown = "";
  private readonly body = make("div");
  constructor(private readonly realm: SecretRealm, private readonly ui: HTMLElement, private readonly words: () => readonly string[], private readonly tell: (words: string) => void) {}
  toggle(): void {
    if (this.box) return this.close();
    this.shown = "";
    this.box = originalWindow(this.words()[0]!, { width: 260, height: 400 }, () => this.close(), at(make("div", "well"), 10, 44, 240, 116), at(make("div", "well"), 10, 168, 240, 212), this.body);
    this.draw();
    showWindow(this.ui, this.box);
  }
  close(): void { dropWindow(this.box); this.box = undefined; }
  draw(): void {
    if (!this.box) return;
    const { realm } = this;
    const key = [realm.walk?.isAuto, realm.throwsLeft, realm.log.join("\n")].join("|");
    const clock = this.box.querySelector(".realm-clock");
    if (clock) clock.textContent = this.left();
    if (key === this.shown) return;
    this.shown = key;
    const log = lines(realm.log.join("\n"), [15, 173, 230, 205], "#ffd700");
    log.classList.add("scroll", "realm-log");
    this.body.replaceChildren(...(realm.walk?.isAuto ? this.running() : this.choosing()), log);
    log.scrollTop = log.scrollHeight;
  }
  private running(): readonly HTMLElement[] {
    const { realm } = this;
    const clock = at(make("b", "realm-clock", this.left()), 80, 94, 100, 27);
    return [line(realm.throwsLeft, [40, 54, 180, 18], { color: GOLD, align: "center" }), clock, press("Dừng", [38, 129, 79, 21], "plain", () => realm.stopAuto()), press("Nhanh", [149, 129, 77, 22], "plain", () => realm.askHurry())];
  }
  private choosing(): readonly HTMLElement[] {
    const { realm } = this;
    return [line("Auto：", [20, 54, 60, 18], { color: GOLD }), stepper([80, 52, 66, 22], "Auto", this.throws, MOST, (value) => { this.throws = value; }), line("Lần", [154, 54, 60, 18], { color: GOLD }),
      press("Bắt đầu", [86, 128, 87, 22], "plain", () => {
        if (realm.walk?.hold) return this.tell("Phải ở trạng thái bình thường mới bắt đầu tầm bảo");
        if (this.throws < 1) return;
        if (this.throws > (realm.walk?.plain ?? 0)) return this.tell(this.words()[15]!);
        realm.startAuto(this.throws);
      })];
  }
  private left(): string {
    const seconds = Math.max(0, Math.ceil((this.realm.nextAt - Date.now()) / SECOND));
    return `${twoDigits(Math.floor(seconds / MINUTE))}:${twoDigits(seconds % MINUTE)}`;
  }
}
