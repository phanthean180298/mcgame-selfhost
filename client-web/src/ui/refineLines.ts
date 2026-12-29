/** The lines of a second magic weapon in the words and colours of the original. */
import type { Bonus } from "../game/items.ts";
import { FULL, lineColor, lineLeast, lineTop, STONE_PRICE } from "../game/workshopMagic.ts";
import { make } from "./dom.ts";
import { number } from "./data.ts";
import { bonusWords } from "./itemView.ts";

const COLORS = ["green", "blue", "purple", "orange"] as const;
export const AUTO_BUY = "Tự mua Đá Tẩy Luyện khi hết đá";
export const AUTO_BUY_TIP = `Giá của Đá Tẩy Luyện là ${STONE_PRICE} vàng`;
export const ONLY_VIP = "Chỉ có VIP mới sử dụng được chức năng Tẩy Luyện Hàng Loạt";
export const NO_STONES = "Không đủ Đá Tẩy Luyện";
export const ONE_OPEN = "Tẩy luyện ít nhất cần 1 dòng thuộc tính";
/** The server keeps only the last results, so new ones push out those that were not saved. */
export const DROPS_BATCH = "Sau khi tẩy luyện, dữ liệu tẩy luyện hàng loạt sẽ không được lưu, xác nhận tiếp tục?";
export const DROPS_ONE = "Sau khi tẩy luyện hàng loạt, dữ liệu tẩy luyện sẽ không được lưu, xác nhận tiếp tục?";
export const SURE_KEEP = "Xác nhận lưu dữ liệu tẩy luyện này?";

export function refinedLine(line: Bonus, hasRange = false): HTMLElement {
  const color = lineColor(line);
  const words = make("p", "work-refined", `${bonusWords(line)}${color === FULL ? "(Đầy)" : ""}`);
  words.dataset.quality = COLORS[color]!;
  if (hasRange) words.append(make("span", "", `(${number.format(lineLeast(line))}-${number.format(lineTop(line))})`));
  return words;
}
