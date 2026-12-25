/** The event buttons at the top right: two rows, turned row by row, and a small button that folds them away. */
import { pageStart } from "../game/events.ts";
import { make } from "./dom.ts";
import { sign, type IconName } from "./frame.ts";

/** Event numbers of the original with their picture and name. Numbers without a sharpened picture are left out for now. */
const EVENTS: Readonly<Record<number, readonly [icon: IconName, name: string]>> = {
  0: ["events", "Sự kiện"], 2: ["zodiac", "Tinh cung"], 9: ["newserver", "Sự kiện mới"], 12: ["shining", "Sao"], 13: ["calamity", "Kiếp nạn"], 14: ["cards", "Thẻ bài"], 16: ["quiz", "Đố vui"],
  18: ["oracle", "Xủ quẻ"], 19: ["vip", "Shop VIP"], 22: ["arena", "C.trường"], 24: ["formation", "Bí trận"], 25: ["festival", "Lễ hội"], 26: ["medal", "Ấn chương"], 27: ["maze", "Mê trận"], 28: ["energy", "N.lượng"],
  29: ["evolve", "Tiến hóa"], 35: ["talent", "T.phú pet"], 38: ["mirage", "Ảo cảnh"], 39: ["seal", "Ấn thạch"], 41: ["plaza", "Kỳ thạch"], 43: ["trials", "R.luyện"], 44: ["battlefield", "Tula"], 48: ["dungeon", "Phụ bản"], 49: ["beasts", "Sổ ma thú"], 51: ["furnace", "Lò luyện"],
  55: ["tripletown", "Tiêu trừ hoan lạc"], 56: ["monthwelfare", "Lợi tức mua sắm"], 57: ["obsidian", "Hắc diệu"], 58: ["petsoul", "Hồn pet"], 59: ["secret", "Bí cảnh"], 61: ["warsoul", "C.hồn"], 63: ["party", "Đại tiệc"], 64: ["heart", "Ma tâm"],
  65: ["signin", "Báo danh"], 66: ["crystal", "Pha lê"], 68: ["spirit", "Cầu hồn"], 71: ["gems", "Linh thạch"], 72: ["explorer", "H.chương"], 75: ["carving", "Điêu khắc"], 79: ["match3", "Tiêu trừ"],
  80: ["course", "Khóa học"], 81: ["phantom", "Ảo ma"], 82: ["imprint", "Bảng khắc"], [-1]: ["welfare", "Phúc lợi"],
};
/** Kính hỷ stands alone at the left, as in the original. */
const TREAT = -2;
/** Phúc lợi is no event of the server. The old program shows it at the end of the row. */
const ALWAYS = [-1];
const COLUMNS = 8;
const FEW_COLUMNS = 5;
const narrow = matchMedia("(max-width: 620px)");
const low = matchMedia("(max-height: 480px)");

export class EventBar {
  private readonly grid = make("div", "event-grid");
  private readonly up = this.turner("▲", "Hàng trước", -1);
  private readonly down = this.turner("▼", "Hàng sau", 1);
  private readonly count = make("span");
  private readonly fold = make("button", "event-turn side-fold");
  private readonly side = make("div", "event-side");
  private ids: readonly number[] = [];
  private page = 0;
  private folded = false;

  constructor(ui: HTMLElement, private readonly press: (id: number, name: string) => void) {
    const treat = sign("chest", "Kính hỷ", () => press(TREAT, "Kính hỷ"));
    treat.classList.add("event-treat");
    this.side.append(treat, this.up, this.count, this.down);
    this.fold.type = "button";
    this.fold.addEventListener("click", () => { this.folded = !this.folded; this.draw(); });
    const bar = make("nav", "event-bar", this.side, this.grid, this.fold);
    bar.ariaLabel = "Sự kiện";
    ui.append(bar);
    for (const size of [narrow, low]) size.addEventListener("change", () => this.draw());
  }
  show(ids: readonly number[]): void {
    this.ids = [...ids, ...ALWAYS].filter((id) => id in EVENTS);
    this.draw();
  }

  private turner(words: string, name: string, step: number): HTMLButtonElement {
    const button = make("button", "event-turn", words);
    button.type = "button";
    button.ariaLabel = name;
    button.addEventListener("click", () => { this.page += step; this.draw(); });
    return button;
  }
  private draw(): void {
    const [columns, rows] = [narrow.matches ? FEW_COLUMNS : COLUMNS, low.matches ? 1 : 2];
    const { page, pages, start } = pageStart(this.page, this.ids.length, columns, rows);
    this.page = page;
    this.grid.hidden = this.folded;
    this.side.hidden = this.folded;
    this.side.classList.toggle("one-page", pages === 1);
    this.grid.parentElement!.classList.toggle("one-row", this.ids.length <= columns);
    this.fold.hidden = this.ids.length === 0;
    this.fold.ariaExpanded = String(!this.folded);
    this.fold.ariaLabel = this.folded ? "Hiện sự kiện" : "Ẩn sự kiện";
    this.up.disabled = page === 0;
    this.down.disabled = page === pages - 1;
    this.count.textContent = String(page + 1);
    this.grid.style.gridTemplateColumns = `repeat(${columns}, var(--event-size))`;
    this.grid.replaceChildren(...this.ids.slice(start, start + columns * rows).map((id) => { const [icon, name] = EVENTS[id]!; return sign(icon, name, () => this.press(id, name)); }));
  }
}
