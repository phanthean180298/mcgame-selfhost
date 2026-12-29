/** Everything that gathering shows on the main screen: the waiting bar, the window for gloves, the box over a place, the questions at the own fields and the sign for ripe crops. */
import { dict } from "../game/battle.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import type { Scene } from "../world/scene.ts";
import { askBox } from "./ask.ts";
import type { BagPanel } from "./bagPanel.ts";
import { coloured } from "./colouredWords.ts";
import { GatherBar, RipeSign } from "./gatherBar.ts";
import { ProductPanel } from "./productPanel.ts";
import { SpotTip } from "./spotTip.ts";

const NO_GOLD = 20;
export function showGathering(session: Session, scene: Scene, ui: HTMLElement, tell: (words: string) => void, bag: BagPanel): ProductPanel {
  const bar = new GatherBar(ui, () => session.sendOnly("quitGatheringClinet"));
  session.listen("onGathering", (value) => { const { hint, delay } = dict(value); bar.play(String(hint ?? ""), Number(delay) || 0); });
  session.listen("quitGathering", (words) => { bar.hide(); if (typeof words === "string" && words) tell(words); });
  const ripe = new RipeSign(ui);
  session.listen("onGetRipeMsg", (words) => { if (words) ripe.add(String(words)); });
  session.listen("onSystemMsgCode", (code) => { if (Number(code) === NO_GOLD) tell("Nguyên bảo không đủ."); });
  /** The answers of the player go back as calls of their own. */
  const question = (call: string, answer: string, wordsFor: (cost: number) => string): void =>
    session.listen(call, (plot: Value | undefined, cost: Value | undefined) => askBox(ui, "Nông trại", coloured(wordsFor(Number(cost))), () => session.sendOnly(answer, plot ?? null)));
  question("doubleHarvest", "doDoubleHarvest", () => "Người trồng trọt có thể trả một ít vàng để dùng Thuốc Tăng Trưởng tăng cao sản lượng nông sản!");
  question("ripenImmediately", "ripenImmediately", (cost) => `Tốn {#ff0000|${cost}} vàng để Lập tức thu hoạch?`);
  question("uproot", "uproot", (cost) => `Cần tốn {#ff0000|${cost}}vàng để Diệt cỏ?`);
  scene.onHover = new SpotTip(session).look;
  return new ProductPanel(session, ui, bag, tell);
}
