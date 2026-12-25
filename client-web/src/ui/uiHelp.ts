/** What each part of the screen is for (UIHelp). The original lays its words over the screen; here each part carries a number and the words stand in one list, so that they fit on a phone too. */
import "./uiHelp.css";
import { make } from "./dom.ts";

const DOT = 18;
const PARTS: readonly (readonly [part: string, words: string])[] = [
  ["aside.portraits > div:first-child", "Trạng thái người chơi, nhấp để xem thuộc tính"],
  ["aside.portraits .pet-line-box", "Biểu tượng pet, hiển thị trạng thái hiện tại của pet, nhấn vào biểu tượng để mở giao diện thuộc tính pet"],
  ["nav.event-bar .event-grid", "Các hoạt động và sự kiện đang mở"],
  [".hud .channel", "Nút đổi kênh"],
  [".hud .place", "Thông tin vị trí bản đồ"],
  [".hud .clock", "Thời gian thực và thời gian server"],
  [".hud .net", "Tình trạng mạng"],
  ["nav.map-bar button[aria-label='Shop']", "Shop"],
  ["nav.map-bar button[aria-label='Cách chơi']", "Hiển thị giao diện đề nghị chơi"],
  ["nav.map-bar button[aria-label='Xếp hạng']", "Hiển thị bảng xếp hạng"],
  ["nav.map-bar button[aria-label*='PK']", "Chỉnh PK"],
  ["nav.map-bar button[aria-label='Thiết lập']", "Hiển thị thiết lập"],
  ["nav.map-bar button[aria-label='Bản đồ']", "Đóng mở bản đồ"],
  ["nav.map-bar button[aria-label='Trợ giúp']", "Hiển thị hướng dẫn"],
  ["nav.side-menu .side-list", "Chế tạo, luyện hóa, auto và các chức năng khác"],
  ["nav.side-menu .side-fold", "Đóng mở thanh"],
  [".chat .chat-body", "Khu hiển thị trò chuyện có thể chọn các kênh khác nhau, trang tổng hợp có thể do người chơi tự chọn"],
  [".chat .chat-room", "Đổi kênh chat và chọn tổng hợp"],
  [".chat .chat-face", "Biểu tượng"],
  ["nav.quick-bar .quick-inside", "Thanh phím tắt vật phẩm kỹ năng"],
  ["nav.quick-bar .quick-lock", "Nút khóa phím tắt"],
  [".auto-square", "Đóng mở auto"],
  ["nav.main-bar", "Thanh nút chức năng, nhấn mở giao diện tương ứng"],
];

export function showUiHelp(ui: HTMLElement): void {
  ui.querySelector(":scope > .ui-help")?.remove();
  const before = document.activeElement;
  const seen = PARTS.flatMap(([part, words]) => {
    const spot = ui.querySelector(part)?.getBoundingClientRect();
    return spot && spot.width > 0 && spot.height > 0 ? [{ spot, words }] : [];
  });
  const marks = seen.flatMap(({ spot }, index) => {
    const frame = make("i", "ui-frame");
    Object.assign(frame.style, { left: `${spot.left}px`, top: `${spot.top}px`, width: `${spot.width}px`, height: `${spot.height}px` });
    const dot = make("b", "ui-dot", String(index + 1));
    Object.assign(dot.style, { left: `${Math.min(innerWidth - DOT, Math.max(0, spot.left - DOT / 3))}px`, top: `${Math.min(innerHeight - DOT, Math.max(0, spot.top - DOT / 3))}px` });
    return [frame, dot];
  });
  const list = make("ol", "scroll", ...seen.map(({ words }) => make("li", "", words)));
  const all = Object.assign(make("button", "ui-help", ...marks, make("div", "ui-words", make("h2", "", "Hướng dẫn giao diện"), list, make("p", "", "Nhấp vào bất cứ đâu để đóng"))), { type: "button", ariaLabel: "Hướng dẫn giao diện, nhấp để đóng" });
  const close = (): void => { all.remove(); removeEventListener("keydown", escape, true); if (before instanceof HTMLElement) before.focus(); };
  const escape = (event: KeyboardEvent): void => { if (event.key === "Escape") { event.stopPropagation(); close(); } };
  all.addEventListener("click", close);
  addEventListener("keydown", escape, true);
  ui.append(all);
  all.focus();
}
