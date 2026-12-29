/** The automatic walk of the Secret Realm in the places of the original (SecretTreasureHuntAutoPlay). */
import { SecretRealm } from "../game/secretRealm.ts";
import { clock } from "../game/stars.ts";
import { make } from "./dom.ts";
import { line, press, stepper } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const SECOND = 1000;
export class RealmAuto {
  private box: HTMLElement | undefined;
  private throws = 1;
  private readonly body = make("div");
  private readonly log = at(make("p", "realm-log scroll"), 18, 176, 224, 196);
  constructor(private readonly realm: SecretRealm, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}
  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow("Tự động tầm bảo", { width: 260, height: 400 }, () => this.close(), at(make("div", "well"), 10, 44, 240, 116), at(make("div", "well"), 10, 168, 240, 212), this.log, this.body);
    this.draw();
    showWindow(this.ui, this.box);
  }
  close(): void { dropWindow(this.box); this.box = undefined; }
  draw(): void {
    if (!this.box) return;
    const { realm } = this;
    this.log.textContent = realm.log.join("\n");
    this.log.scrollTop = this.log.scrollHeight;
    if (realm.walk?.isAuto) {
      this.body.replaceChildren(line(`Đang tự động tầm bảo${realm.autoLeft > 0 ? `: còn ${realm.autoLeft}` : ""}`, [20, 54, 220, 20], { align: "center" }), line(this.left(), [80, 92, 100, 26], { align: "center", size: 18, color: "#ffff00" }),
        press("Dừng", [38, 128, 79, 22], "plain", () => realm.stopAuto()), press("Nhanh", [149, 128, 77, 22], "plain", () => realm.askHurry()));
      return;
    }
    const most = realm.walk?.plain ?? 0;
    this.throws = Math.min(this.throws, Math.max(1, most));
    this.body.replaceChildren(line("Auto:", [20, 56, 56, 20]), stepper([80, 52, 72, 26], "Số lần tự động", this.throws, most, (value) => { this.throws = value; }), line("Lần", [158, 56, 40, 20]),
      press("Bắt đầu", [86, 128, 88, 22], "plain", () => { if (this.throws < 1 || most < 1) this.tell("Không đủ Xí Ngầu Thường"); else realm.startAuto(this.throws); }));
  }
  private left(): string { return this.realm.nextAt > 0 ? clock(Math.max(0, (this.realm.nextAt - Date.now()) / SECOND)) : "..."; }
}
