/** The two side bags: what lies in them, and the calls of each. The server counts their places from 1. */
import { dict, type Dict } from "./battle.ts";
import { ownedOf, type Owned } from "./items.ts";

export interface SideBag { readonly pages: number; readonly size: number; readonly things: ReadonlyMap<number, Owned> }
export const SIDE_BAGS = [
  { name: "Túi mở rộng di động", open: "openTempSlot", put: "addtItemFromBag", take: "tempToBag", words: "1.Túi tiện dụng hiện chỉ có thể đặt vào bảo thạch, lông vũ, nguyên liệu chế tạo, nguyên liệu sản xuất.\n2.Các ô đặt nguyên liệu sẽ tăng theo số ô Túi Tiện Dụng\n3.Ô Túi Tiện Dụng sẽ bị khóa sau khi dùng và không thể thay đổi. Có thể đổi sang dùng các ô Túi Tiện Dụng tương đồng hoặc cao hơn.\n4.Các ô Túi Tiện Dụng sau khi hết hạn sẽ không được đặt vật phẩm vào." },
  { name: "Túi ma tâm tạm thời", open: "openmxTempSlot", put: "addmxFromBag", take: "mxtempToBag", words: "1. Ma tâm rơi từ quái sẽ vào túi ma tâm tạm thời, nếu đầy sẽ không thể nhận thêm.\n2. Đặt túi tiện dụng có ô chứa vào để tăng số ô của túi.\n3. Túi tiện dụng sau khi dùng sẽ bị khóa, không thể tháo. Túi thấp không thể thay túi cao; túi vĩnh viễn không thể bị thay thế bởi túi cùng cấp.\n4. Túi tiện dụng có thời hạn, khi hết hạn chỉ có thể lấy vật phẩm ra, không thể bỏ vào." },
] as const;
export const sideBagOf = (about: Dict): SideBag => ({
  pages: Number(about.tempbagNum ?? 0) || 0, size: Number(about.tempSlotNum ?? 0) || 0,
  things: new Map(Object.entries(dict(about.tempList)).map(([place, thing]) => [Number(place), ownedOf(thing)])),
});
