/** The small things that are used on somebody: their numbers in the item table, the month ones too. */
import "./personUses.css";
import type { Session } from "../game/session.ts";
import { askWord, countInput } from "./ask.ts";
import { make } from "./dom.ts";
import { hint } from "./hover.ts";

export interface Use { readonly picture: string; readonly name: string; readonly things: readonly number[]; readonly none: string; readonly call: string; readonly count?: string; /** What one of it does to the fame of the person. */ readonly step?: number }
export const USES = {
  seek: { picture: "personseek", name: "Sử dụng Thiên Nhãn Phù", things: [1033, 1482], none: "Bạn không có Thiên Nhãn Phù.", call: "useSeek" },
  track: { picture: "persontrack", name: "Sử dụng Truy Hồn Phù", things: [1034, 1483], none: "Bạn không có Truy Hồn Phù.", call: "useTrack" },
  flower: { picture: "personflower", name: "Sử dụng Tiên Hoa", things: [724], none: "Bạn không có Tiên Hoa.", call: "addPopNum", count: "Chọn số lượng Tiên Hoa tặng:", step: 1 },
  egg: { picture: "personegg", name: "Sử dụng Trứng Gà", things: [783], none: "Bạn không có Trứng Gà.", call: "delPopNum", count: "Chọn số trứng cần dùng: ", step: -1 },
  raving: { picture: "useraving", name: "Sử dụng Thẻ Mê Ngữ", things: [1405], none: "Bạn không có Thẻ Mê Ngữ.", call: "useFootle" },
} as const satisfies Readonly<Record<string, Use>>;

/** A small picture to press. It tells when the bag has none of the thing. */
export function useButton(session: Session, ui: HTMLElement, use: Use, name: string, tell: (words: string) => void, used: (count: number) => void = () => undefined): HTMLButtonElement {
  const element = hint(make("button", `person-use ${use.picture}`), use.name);
  Object.assign(element, { type: "button", ariaLabel: use.name });
  element.addEventListener("click", (event) => {
    event.stopPropagation();
    const have = [...session.things.values()].filter((one) => !one.equipment && use.things.includes(one.template)).reduce((sum, one) => sum + one.count, 0);
    if (have <= 0) return tell(use.none);
    if (!use.count) return session.sendOnly(use.call, name);
    askWord(ui, "", use.count, countInput(1, have), (word) => {
      const count = Math.floor(Number(word));
      session.sendOnly(use.call, name, count);
      used(count);
    });
  });
  return element;
}
