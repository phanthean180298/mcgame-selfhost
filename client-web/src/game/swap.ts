/** What the two exchanges of VIP take and give, and where the original shows it. */
type Place = readonly [left: number, top: number];
export interface Kind { readonly title: string; readonly width: number; readonly height: number; readonly call: string; readonly intro: string; readonly groups: readonly (readonly number[])[]; readonly source: Place; readonly places: readonly Place[]; readonly names?: readonly string[]; readonly picksCount: boolean; readonly note: number; readonly go: Place; readonly nothing: string }
const SIGNS = ["B.Dương", "K.Ngưu", "SO Tử", "Cự Giải", "Sư Tử", "Xử Nữ", "Th.Bình", "Hổ Cáp", "N.Mã", "Ma Kết", "B.Bình", "S.Ngư"] as const;
const FIRST_STONE = 3316;
export const GEMS: Kind = { title: "Đổi bảo thạch", width: 306, height: 242, call: "pmJewelExchage", intro: "Cần đặt bảo thạch vào ô\n(Cần là phẩm chất tím trở lên)", groups: [[55, 56, 57, 58, 59], [60, 61, 62, 63, 64]], source: [134, 84], places: [[49, 142], [221, 142], [107, 142], [160, 142]], picksCount: false, note: 182, go: [128, 204], nothing: "Trong túi không có bảo thạch tím hoặc cam." };
export const STONES: Kind = { title: "Đổi Tinh Toái", width: 275, height: 390, call: "pmStarExchage", intro: "Đặt tinh toái cần đổi vào ô\nTỉ lệ đổi: (1 : 1)", groups: [SIGNS.map((_, at) => FIRST_STONE + at)], source: [70, 96], places: SIGNS.map((_, index) => [43 + 50 * (index % 4), 151 + 56 * Math.floor(index / 4)]), names: SIGNS, picksCount: true, note: 316, go: [110, 340], nothing: "Trong túi không có tinh toái." };

export const swapsFor = (kind: Kind, template: number): readonly number[] => {
  const group = kind.groups.find((all) => all.includes(template)) ?? [];
  return kind.names ? group : group.filter((id) => id !== template);
};
