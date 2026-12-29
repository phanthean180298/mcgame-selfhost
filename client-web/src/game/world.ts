/** The places on the two pictures of the world, where WorldMap.as of the original has them, and the level of each map from the game data. */
import { wayTo, type Ways } from "./quests.ts";
import { REACHED } from "./special.ts";
export type Side = "town" | "below" | "left" | "right";
export interface Spot { readonly map: number; readonly land: number; /** In percent of the picture. */ readonly x: number; readonly y: number; readonly level: number; /** Towns have a plate below their drawing, other places a dot with the name beside it. */ readonly side: Side }

export const LANDS: readonly string[] = ["Đại Lục", "Vùng Đất Xa"];
const ROWS: readonly (readonly [map: number, land: number, x: number, y: number, level: number, side: Side])[] = [
  [1, 1, 32.9, 33.6, 1, "town"], // Xuất Vân Thôn
  [2, 1, 43.1, 38.3, 5, "left"], // Đông Xuất Vân
  [3, 1, 37.1, 26.0, 2, "right"], // Vân Đài
  [4, 1, 29.6, 24.2, 8, "left"], // Thiện Tĩnh Địa
  [5, 1, 37.9, 48.8, 30, "left"], // Lê Dương Thôn
  [6, 1, 41.6, 49.3, 40, "right"], // Lê Dương Nam
  [7, 1, 42.8, 65.4, 75, "left"], // Quân Cổ Đạo
  [8, 1, 31.6, 42.5, 30, "left"], // Tháp Khắc Nguyên
  [9, 1, 50.1, 44.7, 10, "town"], // Đông Huyền Thành
  [10, 1, 58.3, 22.0, 10, "town"], // Tinh Linh Thành
  [11, 1, 34.1, 66.8, 10, "town"], // Linh Vũ Tộc
  [12, 1, 66.0, 40.0, 10, "town"], // Bàn Địa Tộc
  [13, 1, 59.2, 55.5, 10, "town"], // Liêu Vân Tộc
  [14, 1, 26.7, 50.4, 30, "left"], // Hư Không Mạc
  [15, 1, 42.8, 42.5, 10, "left"], // Lê Dương Bắc
  [16, 1, 38.2, 58.4, 65, "right"], // Ngọc Phong Lâm
  [17, 1, 36.9, 43.9, 10, "below"], // Lê Dương Đảo
  [18, 1, 45.8, 63.9, 80, "right"], // Kỳ Thạch Địa
  [19, 1, 39.6, 70.3, 86, "right"], // Linh Lan
  [20, 1, 41.2, 85.3, 105, "right"], // Thánh Ước Địa
  [21, 1, 31.2, 96.8, 86, "right"], // Chỉ Phong Cốc
  [22, 1, 64.3, 78.3, 75, "left"], // Tuyết Lâm
  [23, 1, 38.3, 75.6, 90, "right"], // Phục Ma Cốc
  [24, 1, 50.5, 14.2, 95, "left"], // Hộ Chi Địa
  [25, 1, 49.9, 30.5, 10, "town"], // Lưu Hỏa Tộc
  [26, 1, 58.3, 29.0, 10, "right"], // Quang Bình Nguyên
  [27, 1, 61.6, 14.1, 30, "right"], // Trầm Thụy Lâm
  [28, 1, 56.8, 8.9, 70, "left"], // Vân Lộc Sơn
  [29, 1, 36.2, 79.5, 95, "left"], // Mê Quang Tự
  [30, 1, 47.5, 79.6, 50, "town"], // Quyến Cố Thành
  [31, 1, 71.8, 66.4, 10, "town"], // Tiên Lạp Thành
  [32, 1, 74.4, 54.2, 10, "town"], // Thiên Khung Tộc
  [33, 1, 67.4, 59.8, 10, "below"], // Lạp Tuyết Địa
  [34, 1, 62.6, 66.4, 20, "left"], // Anh Vũ Cảnh
  [35, 1, 69.3, 74.7, 60, "right"], // Băng Tuyết Nguyên
  [36, 1, 36.6, 85.5, 100, "below"], // Thần Di Cảnh
  [37, 1, 42.4, 18.8, 140, "left"], // Cổ Thành
  [38, 1, 26.9, 82.5, 10, "town"], // Bàng Bối Thành
  [39, 1, 25.3, 58.4, 10, "town"], // Huyền Lâm Tộc
  [40, 1, 28.8, 68.9, 10, "left"], // Thiên Lục Châu
  [41, 1, 29.2, 88.6, 20, "left"], // Kỵ Bình Nguyên
  [42, 1, 31.0, 92.6, 50, "left"], // Cổ Đạo
  [43, 1, 65.7, 82.6, 110, "right"], // Đoạn Cốc
  [44, 1, 27.2, 96.3, 135, "left"], // Đăng Vân Địa
  [55, 2, 39.8, 24.4, 50, "town"], // Điêu Linh Thôn
  [56, 2, 45.9, 40.2, 120, "town"], // Mị Hoặc Lâm
  [61, 2, 27.7, 83.0, 100, "town"], // Tử Tức Đảo
  [67, 2, 34.5, 77.6, 100, "town"], // Vĩnh Dạ Cảng
  [70, 2, 40.7, 67.9, 105, "town"], // Mã Thạch Tuyết
  [71, 2, 55.9, 50.6, 120, "town"], // Thiên Đường Thần Thánh
  [88, 2, 69.0, 36.6, 150, "town"], // Thiên Không Thành
  [525, 2, 62.8, 87.9, 30, "town"], // Thành Phố Chìm
];
export const SPOTS: readonly Spot[] = ROWS.map(([map, land, x, y, level, side]) => ({ map, land, x, y, level, side }));
export const landOf = (map: number): number => SPOTS.find((spot) => spot.map === map)?.land ?? 1;

/** The scrolls that carry somebody to a place on the picture. The server takes one with an end date first, then a plain one, then gold. */
const SCROLL = 1036;
const GROUP_SCROLL = 2947;
const TIMED = [1363, 2946, 1515];
const GROUP_TIMED = [2948, 2949, 2950, 3722, 4941, 4942];
const [PRICE, GROUP_PRICE] = [3, 5];
export interface Scroll { readonly template: number; readonly equipment: boolean; readonly until?: number }
/** The place nearest to a map that a scroll carries to: the map itself, or one from which a road leads there. */
export function landingFor(ways: Ways, map: number): number | undefined {
  if (REACHED.includes(map)) return map;
  return REACHED.flatMap((from) => { const found = wayTo(ways, from, map); return found ? [{ from, far: found.maps }] : []; }).sort((one, two) => one.far - two.far)[0]?.from;
}
/** What a journey costs. On the map of the world only a journey for gold asks first. It is free while a scroll with an end date is good. */
export function fareFor(bag: readonly Scroll[], group: boolean, now: number, gold: string): { readonly asks: boolean; readonly free: boolean; readonly words: string } {
  const things = bag.filter(({ equipment }) => !equipment);
  const timed = group ? GROUP_TIMED : [...TIMED, ...GROUP_TIMED];
  if (things.some(({ template, until }) => timed.includes(template) && until !== undefined && until > now)) return { asks: false, free: true, words: "Tiêu Diêu Phù của bạn còn hạn, không tốn thêm." };
  const has = (one: number): boolean => things.some(({ template }) => template === one);
  if (!group && has(SCROLL)) return { asks: false, free: false, words: "Tốn 1 Tiêu Diêu Phù." };
  if (has(GROUP_SCROLL)) return { asks: false, free: false, words: "Tốn 1 Tiêu Diêu Phù Cao Cấp." };
  return { asks: true, free: false, words: `Bạn không có Tiêu Diêu Phù${group ? " Cao Cấp" : ""}, sẽ tốn ${group ? GROUP_PRICE : PRICE} ${gold}.` };
}
