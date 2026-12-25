/** The buttons that stood round the small map of the original, in the same places: ranking, PK, settings, how to play, map, help and the big shop. */
import "./mapBar.css";
import { attempt } from "./ask.ts";
import { make } from "./dom.ts";
import { button, panel, sign, type IconName } from "./frame.ts";

type Name = "shop" | "howto" | "rank" | "pk" | "gear" | "world" | "help";
const BUTTONS: readonly (readonly [icon: IconName, name: Name, words: string])[] = [
  ["shop", "shop", "Shop"], ["howto", "howto", "Cách chơi"], ["rank", "rank", "Xếp hạng"], ["gear", "gear", "Thiết lập"], ["world", "world", "Bản đồ"], ["help", "help", "Trợ giúp"],
];
export interface PkSetting { readonly notes: number; readonly allowsPk: boolean; allowPk(on: boolean): Promise<void> }

export function showMapBar(ui: HTMLElement, session: PkSetting, presses: Partial<Readonly<Record<Name, () => void>>>, tell: (words: string) => void): void {
  const place = (name: Name, element: HTMLButtonElement): HTMLButtonElement => {
    element.dataset.name = name;
    element.title = element.ariaLabel ?? "";
    return element;
  };
  const bar = make("nav", "map-bar", ...BUTTONS.map(([icon, name, words]) => place(name, sign(icon, words, presses[name] ?? (() => tell(`${words} chưa có trong bản mới.`))))));
  bar.ariaLabel = "Quanh bản đồ";
  const change = (on: boolean): void => void attempt(session, tell, session.allowPk(on), "Chưa đổi được thiết lập PK.").then(draw);
  /** Switching it on asks first, because others may attack from then on. */
  const pressed = (): void => {
    if (session.allowsPk) return change(false);
    const box = panel("Cho phép PK?", () => box.remove(), make("p", "", "Khi ra khỏi thành, người chơi khác có thể tấn công bạn bất cứ lúc nào. Thua thì nhân vật gục ngã, có thể dùng Hình Nhân để hồi sinh tại chỗ."),
      make("div", "row", button("Thôi", "plain", () => box.remove()), button("Cho phép", "main", () => { box.remove(); change(true); })));
    ui.append(box);
    box.querySelector<HTMLButtonElement>(".btn")?.focus();
  };
  const draw = (): void => {
    const next = place("pk", session.allowsPk ? sign("pkon", "Đang cho phép PK", pressed) : sign("pkoff", "Đang tắt PK", pressed));
    const now = bar.querySelector('[data-name="pk"]');
    if (now) now.replaceWith(next);
    else bar.querySelector('[data-name="rank"]')!.after(next);
  };
  draw();
  ui.append(bar);
}
