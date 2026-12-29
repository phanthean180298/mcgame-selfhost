/** "Thăng tự động": the player types a sum of gold and the thing is raised until the sum is gone. The original has no such window; it is made of the same parts as "Chọn số lượng". Closing it, or the window below it, ends the run. */
import "./autoRise.css";
import type { Dict } from "../game/battle.ts";
import { lookAt, MOST_GOLD, paysChosen, reasonWords, rise, type Report, type Rise, type RiseKind, type RiseLook } from "../game/autoRise.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { line, lines, press, stepper, type Spot } from "./exact.ts";
import { originalWindow } from "./original.ts";

export interface Rising {
  readonly session: Session;
  readonly tell: (words: string) => void;
  /** Any part of the window that asks. */
  readonly over: HTMLElement;
  readonly name: string;
  readonly rise: Rise;
  /** What the answers of the single tries said, for windows that hear of a change in no other way. */
  readonly changed?: (news: Dict) => void;
  /** Some things have no level to stop at: this says what is counted instead. */
  readonly counted?: string;
}
const SIZE = { width: 270, height: 232 };
const [YELLOW, CYAN, RED] = ["#ffff00", "#00ffff", "#ff4040"] as const;
/** What is used before gold, and what a try costs besides. */
const FIRST: Partial<Record<RiseKind, string>> = {
  awaken: "Dùng Hỗn Độn Ma Tinh trong túi trước, mỗi lần vẫn trừ bạc.", contract: "Dùng Đá Khế Ước trong túi trước.", vessel: "Dùng Ma Năng trước.", heart: "Dùng Tâm Tinh Thạch trước. Dung luyện sẽ dùng cả Ma Tâm trong túi.",
};
let shown: HTMLElement | undefined;
let running = false;
/** While a run goes on, a window need not tell of every single try. */
export const isRising = (): boolean => running;

export function openRise(rising: Rising): void { void attempt(rising.session, rising.tell, askRise(rising), "Chưa mở được Thăng tự động."); }
export const autoPress = (spot: Spot, isOff: boolean, asked: () => Rising | undefined): HTMLButtonElement => {
  const button = press("Tự động", spot, "plain", () => { const rising = asked(); if (rising) openRise(rising); });
  button.disabled = isOff;
  return button;
};

async function askRise(rising: Rising): Promise<void> {
  if (running) return rising.tell("Đang thăng tự động, hãy dừng lượt đó trước.");
  const now = await lookAt(rising.session, rising.rise);
  if (now.refusal) return rising.tell(now.refusal);
  if (now.level >= now.most) return rising.tell("Đã đạt cấp cao nhất.");
  const over = rising.over.closest<HTMLElement>(".original");
  if (over && !running) open(over, rising, now);
}

function open(over: HTMLElement, rising: Rising, first: RiseLook): void {
  shown?.remove();
  const coin = paysChosen(rising.rise.kind) && rising.session.pay.gold === "goldBind" ? "kim phiếu" : "vàng";
  const most = Math.min(MOST_GOLD, first.purse);
  let [gold, stop, wantsMore] = [0, 0, true];
  const body = make("div");
  const box = originalWindow("Thăng tự động", SIZE, () => { wantsMore = false; box.remove(); }, body);
  box.classList.add("auto-rise");
  const counted = (level: number): string => (rising.counted ? `${rising.counted}: ${number.format(level)}` : `Cấp hiện tại: ${level}/${first.most}`);

  const ask = (now: RiseLook): void => {
    const field = (value: number): HTMLElement => stepper([92, 82, 104, 22], `Số ${coin} tiêu hao`, value, most, (typed) => { gold = typed; });
    let typed = field(gold);
    const all = press("Tối đa", [201, 82, 52, 22], "plain", () => { gold = most; const next = field(gold); typed.replaceWith(next); typed = next; });
    const start = press("Bắt đầu", [62, 196, 66, 23], "plain", go);
    body.replaceChildren(line(rising.name, [10, 38, 250, 20], { align: "center", color: YELLOW }), line(counted(now.level), [15, 58, 120, 20]), line(`Có: ${number.format(first.purse)} ${coin}`, [135, 58, 122, 20], { align: "right" }),
      line(`Số ${coin}:`, [15, 84, 76, 20], { color: CYAN }), typed, all,
      ...(rising.counted ? [] : [line("Dừng ở cấp:", [15, 110, 76, 20], { color: CYAN }), stepper([92, 108, 52, 22], "Dừng ở cấp", stop, first.most, (level) => { stop = level; }), line("(0: không dừng)", [148, 110, 108, 20])]),
      lines(`Lần này cần ${number.format(now.price)} ${coin}. ${FIRST[rising.rise.kind] ?? "Tỉ lệ và giá như bấm tay."} Không tiêu quá số đã nhập.`, [15, 136, 242, 54]),
      start, press("Hủy", [142, 196, 66, 23], "plain", () => box.remove()));
  };
  const show = (report: Report, isOver: boolean): void => {
    const button = isOver ? press("Đóng", [102, 196, 66, 23], "plain", () => box.remove()) : press("Dừng", [102, 196, 66, 23], "plain", () => { wantsMore = false; button.disabled = true; });
    button.disabled = !wantsMore && !isOver;
    const gained = report.level - report.start;
    body.replaceChildren(line(rising.name, [10, 38, 250, 20], { align: "center", color: YELLOW }), line(isOver ? "Kết quả" : "Đang thăng...", [10, 62, 250, 20], { align: "center", color: CYAN }),
      line(`Đã tiêu: ${number.format(report.spent)}/${number.format(gold)} ${coin}`, [15, 86, 242, 20]), line(`Số lần đã thử: ${number.format(report.tries)}`, [15, 106, 242, 20]),
      line(rising.counted ? `${rising.counted}: ${number.format(report.level)} (+${number.format(gained)})` : `Cấp: ${report.start} → ${report.level} (+${gained})`, [15, 126, 242, 20]),
      ...(isOver ? [Object.assign(lines(reasonWords(report), [15, 150, 242, 40], report.words ? RED : YELLOW), { role: "status" })] : []), button);
  };
  function go(): void {
    if (gold < 1) return rising.tell(`Hãy nhập số ${coin} muốn tiêu hao.`);
    if (stop > 0 && stop <= first.level) return rising.tell("Cấp muốn dừng phải cao hơn cấp hiện tại.");
    if (running) return;
    running = true;
    let last: Report = { spent: 0, start: first.level, level: first.level, tries: 0, reason: "", words: "", news: {} };
    show(last, false);
    const told = (report: Report): void => { last = report; if (Object.keys(report.news).length > 0) rising.changed?.(report.news); if (!report.reason) show(report, false); };
    const run = rise(rising.session, rising.rise, gold, stop, told, () => wantsMore && box.isConnected);
    void attempt(rising.session, rising.tell, run, "Lượt thăng tự động đã dừng vì mất liên lạc với máy chủ.").finally(() => {
      running = false;
      const isLost = !last.reason;
      if (box.isConnected) show(isLost ? { ...last, words: "Lượt thăng đã dừng." } : last, true);
      else rising.tell(`${rising.name}: đã tiêu ${number.format(last.spent)} ${coin}, ${rising.counted ? `${rising.counted.toLowerCase()} +${last.level - last.start}` : `cấp ${last.start} → ${last.level}`}.`);
    });
  }
  box.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || running || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    event.target.blur();
    go();
  });
  ask(first);
  shown = box;
  over.append(box);
  const input = box.querySelector("input");
  input?.focus();
  input?.select();
}
