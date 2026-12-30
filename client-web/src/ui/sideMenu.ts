/** The column of word buttons on the right edge of the original, with the arrow that folds it. */
import "./sideMenu.css";
import { make } from "./dom.ts";

const BUTTONS = ["Nạp", "Chế tạo", "Luyện", "Sản xuất", "Auto", "Trợ lý", "Ủy thác", "Trang Viên", "Đấu Pet", "Hoang Thú", "Đa dụng", "Bay"] as const;
export type SideName = (typeof BUTTONS)[number];
/** Small screens start with the column folded. */
const small = matchMedia("(max-width: 959px), (max-height: 480px)");

export function showSideMenu(ui: HTMLElement, presses: Partial<Readonly<Record<SideName, () => void>>>, tell: (words: string) => void): { rename(name: SideName, words: string): void } {
  const all = new Map<SideName, HTMLButtonElement>();
  const list = make("div", "side-list", ...BUTTONS.map((name) => {
    const button = make("button", "word-btn", name);
    button.type = "button";
    button.addEventListener("click", presses[name] ?? (() => tell(`${name} chưa có trong bản mới.`)));
    all.set(name, button);
    return button;
  }));
  const fold = make("button", "side-fold");
  fold.type = "button";
  const set = (open: boolean): void => {
    list.hidden = !open;
    fold.ariaExpanded = String(open);
    fold.ariaLabel = open ? "Ẩn menu" : "Hiện menu";
  };
  fold.addEventListener("click", () => set(list.hidden === true));
  small.addEventListener("change", () => set(!small.matches));
  set(!small.matches);
  const menu = make("nav", "side-menu", fold, list);
  menu.ariaLabel = "Menu bên phải";
  ui.append(menu);
  return { rename: (name, words) => { all.get(name)!.textContent = words; } };
}
