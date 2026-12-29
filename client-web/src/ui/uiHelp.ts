/** What each part of the screen is for (UIHelp): the words lie over the screen beside their parts until the next press, as in the original. On a small screen, where they have no room, the parts carry numbers and the words stand in one list. */
import "./uiHelp.css";
import { make } from "./dom.ts";

type Beside = "right" | "left" | "above" | "inside" | "row";
interface Part { readonly part: string; readonly words: string; readonly beside: Beside; readonly width?: number; readonly lift?: number; readonly share?: number }

const DOT = 18;
const [GAP, LINE] = [8, 17];
/** Below this the words of the parts would lie over each other. */
const ROOM = { width: 1000, height: 560 };
/** The parts at the upper right stand too close for words beside them: their words stand in rows at the left, in the order that keeps the threads from crossing. */
const PARTS: readonly Part[] = [
  { part: "aside.portraits > div:first-child", words: "Trạng thái người chơi, nhấp để xem thuộc tính", beside: "right", width: 176 },
  { part: "aside.portraits .pet-line-box", words: "Biểu tượng pet, hiển thị trạng thái hiện tại của pet, nhấn vào biểu tượng để mở giao diện thuộc tính pet", beside: "right", width: 220 },
  { part: ".hud .channel", words: "Nút đổi kênh", beside: "row" },
  { part: ".hud .place", words: "Thông tin vị trí bản đồ", beside: "row" },
  { part: "nav.map-bar button[aria-label='Cách chơi']", words: "Hiển thị giao diện đề nghị chơi", beside: "row" },
  { part: "nav.map-bar button[aria-label='Xếp hạng']", words: "Hiển thị bảng xếp hạng", beside: "row" },
  { part: "nav.map-bar button[aria-label*='PK']", words: "Chỉnh PK", beside: "row" },
  { part: "nav.map-bar button[aria-label='Thiết lập']", words: "Hiển thị thiết lập", beside: "row" },
  { part: "nav.map-bar button[aria-label='Bản đồ']", words: "Đóng mở bản đồ", beside: "row" },
  { part: "nav.map-bar button[aria-label='Trợ giúp']", words: "Hiển thị hướng dẫn", beside: "row" },
  { part: "nav.map-bar button[aria-label='Shop']", words: "Shop", beside: "row" },
  { part: "nav.side-menu .side-list", words: "Thanh nút chức năng, nhấn mở giao diện tương ứng", beside: "left", width: 110 },
  { part: ".chat .chat-body", words: "Khu hiển thị trò chuyện có thể chọn các kênh khác nhau, trang tổng hợp có thể do người chơi tự chọn", beside: "inside", width: 230 },
  { part: ".chat .chat-room", words: "Đổi kênh chat và chọn tổng hợp", beside: "above", width: 104, lift: 26 },
  { part: ".chat .chat-face", words: "Biểu tượng", beside: "above", lift: 26 },
  { part: ".chat input", words: "Nội dung chat", beside: "inside", share: 0.8 },
  { part: "nav.quick-bar .quick-inside", words: "Thanh phím tắt vật phẩm kỹ năng", beside: "above" },
  { part: "nav.quick-bar .quick-lock", words: "Nút khóa phím tắt", beside: "above", lift: 24 },
  { part: ".auto-square", words: "Đóng mở auto", beside: "above", lift: 24 },
  { part: "nav.main-bar", words: "Khung nút hệ thống, nhấp vào để mở", beside: "left", width: 110 },
];
type Seen = Part & { readonly spot: DOMRect };

/** A thin thread from the words to a part that is not right beside them. */
function thread(from: readonly [number, number], to: readonly [number, number]): HTMLElement {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const all = make("i", "ui-thread");
  Object.assign(all.style, { left: `${from[0]}px`, top: `${from[1]}px`, width: `${Math.hypot(x, y)}px`, rotate: `${Math.atan2(y, x)}rad` });
  return all;
}
function wordsAt(words: string, place: Readonly<Record<string, string>>, width?: number): HTMLElement {
  const all = make("span", "ui-beside", words);
  Object.assign(all.style, place, width === undefined ? { whiteSpace: "nowrap" } : { width: `${width}px` });
  return all;
}
const px = (value: number): string => `${Math.round(value)}px`;

function besideParts(seen: readonly Seen[], ui: HTMLElement): readonly HTMLElement[] {
  const rows = seen.filter(({ beside }) => beside === "row");
  const quests = ui.querySelector(".quest-guide")?.getBoundingClientRect();
  const signs = ui.querySelector("nav.event-bar .event-grid")?.getBoundingClientRect();
  const edge = Math.min(...rows.map(({ spot }) => spot.left), quests?.width ? quests.left : innerWidth) - GAP;
  const top = Math.max(signs?.bottom ?? 0, ...rows.slice(0, 1).map(({ spot }) => spot.bottom)) + GAP;
  return seen.flatMap(({ words, beside, spot, width, lift = 0, share = 0.5 }) => {
    const middle = spot.top + spot.height / 2;
    switch (beside) {
      case "row": {
        const y = top + rows.findIndex((one) => one.words === words) * LINE;
        return [thread([edge + 2, y + LINE / 2], [spot.left + spot.width / 2, middle]), wordsAt(words, { right: px(innerWidth - edge), top: px(y) })];
      }
      case "right": return [wordsAt(words, { left: px(spot.right + GAP), top: px(middle), translate: "0 -50%" }, width)];
      case "left": return [wordsAt(words, { right: px(innerWidth - spot.left + GAP), bottom: px(innerHeight - spot.bottom), textAlign: "right" }, width)];
      case "inside": return [wordsAt(words, { left: px(spot.left + spot.width * share), top: px(middle), translate: "-50% -50%" }, width)];
      case "above": {
        const isRight = spot.left > innerWidth * 0.9;
        const place: Readonly<Record<string, string>> = isRight ? { right: px(Math.max(2, innerWidth - spot.right)) } : { left: px(spot.left) };
        const ends = [spot.left + spot.width / 2, spot.top] as const;
        return [...(lift ? [thread([ends[0], ends[1] - lift], ends)] : []), wordsAt(words, { ...place, bottom: px(innerHeight - spot.top + lift + 1) }, width)];
      }
    }
  });
}
function inList(seen: readonly Seen[]): readonly HTMLElement[] {
  const marks = seen.flatMap(({ spot }, index) => {
    const frame = make("i", "ui-frame");
    Object.assign(frame.style, { left: `${spot.left}px`, top: `${spot.top}px`, width: `${spot.width}px`, height: `${spot.height}px` });
    const dot = make("b", "ui-dot", String(index + 1));
    Object.assign(dot.style, { left: `${Math.min(innerWidth - DOT, Math.max(0, spot.left - DOT / 3))}px`, top: `${Math.min(innerHeight - DOT, Math.max(0, spot.top - DOT / 3))}px` });
    return [frame, dot];
  });
  return [...marks, make("div", "ui-words", make("h2", "", "Hướng dẫn giao diện"), make("ol", "scroll", ...seen.map(({ words }) => make("li", "", words))), make("p", "", "Nhấp vào bất cứ đâu để đóng"))];
}

export function showUiHelp(ui: HTMLElement): void {
  ui.querySelector(":scope > .ui-help")?.remove();
  const before = document.activeElement;
  const seen = PARTS.flatMap((one) => {
    const spot = ui.querySelector(one.part)?.getBoundingClientRect();
    return spot && spot.width > 0 && spot.height > 0 ? [{ ...one, spot }] : [];
  });
  const isWide = innerWidth >= ROOM.width && innerHeight >= ROOM.height;
  const all = Object.assign(make("button", isWide ? "ui-help" : "ui-help listed", ...(isWide ? besideParts(seen, ui) : inList(seen))), { type: "button", ariaLabel: "Hướng dẫn giao diện, nhấp để đóng" });
  const close = (): void => { all.remove(); removeEventListener("keydown", escape, true); if (before instanceof HTMLElement) before.focus(); };
  const escape = (event: KeyboardEvent): void => { if (event.key === "Escape") { event.stopPropagation(); close(); } };
  all.addEventListener("click", close);
  addEventListener("keydown", escape, true);
  ui.append(all);
  all.focus();
}
