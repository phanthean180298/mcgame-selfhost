/** The small windows of the Secret Realm in the places of the original: one die more (SecretTreasureHuntAlertOne), several of them (SecretTreasureHuntAlertPanel) and the prize at the end (SecretTreasureHuntEnd). */
import { MOST_BOUGHT, type SecretRealm } from "../game/secretRealm.ts";
import { make } from "./dom.ts";
import { box as tickBox, line, lines, press, stepper } from "./exact.ts";
import { slot, type Item } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const GOLD = "#ffff00";

/** Asks before a missing die is bought. The box under the button says not to ask again. */
export function askOneMore(ui: HTMLElement, words: readonly string[], question: string, realm: SecretRealm, die: number): void {
  let isQuiet = false;
  const close = (): void => dropWindow(box);
  const quiet = tickBox(words[6]!, [102, 120, 98, 20], isQuiet, () => { isQuiet = !isQuiet; quiet.ariaPressed = String(isQuiet); realm.setQuiet(die, isQuiet); });
  const agree = press(words[2]!, [102, 86, 96, 22], "plain", () => { close(); realm.buy(die, 1); });
  const box: HTMLElement = originalWindow(words[0]!, { width: 300, height: 150 }, close, lines(question, [12, 42, 276, 40]), agree, quiet);
  showWindow(ui, box);
  agree.focus();
}
/** How many dice to buy. There is a limit for each day. */
export function askMany(ui: HTMLElement, words: readonly string[], realm: SecretRealm, die: number, tell: (words: string) => void): void {
  let count = 0;
  const close = (): void => dropWindow(box);
  const gold = { color: GOLD };
  const box: HTMLElement = originalWindow(words[0]!, { width: 300, height: 128 }, close, line(words[1]!, [35, 42, 110, 18], gold), stepper([147, 40, 68, 22], words[1]!, count, MOST_BOUGHT, (value) => { count = value; }),
    line("Còn:", [216, 42, 40, 18], gold), line(String(MOST_BOUGHT - (realm.walk?.bought ?? 0)), [254, 42, 36, 18], gold), line("XN Thường: 20 vàng/lần,  XN MMắn: 50 Vàng/lần", [20, 70, 260, 18], { ...gold, align: "center" }),
    press(words[2]!, [102, 93, 96, 22], "plain", () => { if (count < 1) return tell(words[3]!); close(); realm.buy(die, count); }));
  showWindow(ui, box);
}
/** The large chest at the last place: what was in it, and the way back to the first. */
export function tellEnd(ui: HTMLElement, words: readonly string[], item: Item, again: () => void, leave: () => void): void {
  const [close, answer] = [(): void => dropWindow(box), (done: () => void) => (): void => { close(); done(); }];
  const box: HTMLElement = originalWindow("", { width: 279, height: 180 }, answer(leave), at(make("div", "realm-end"), 5, 30, 270, 145), at(slot(item), 122, 77),
    press(words[9]!, [28, 135, 74, 31], "plain", answer(again)), press(words[10]!, [175, 139, 74, 31], "plain", answer(leave)));
  box.classList.add("nameless");
  box.ariaLabel = words[0]!;
  showWindow(ui, box);
}
