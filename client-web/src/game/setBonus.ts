/** What a whole set of gear adds, as the character window of the original writes it: one signature on every piece, and eight stars or more on every piece. The server adds the same shares. */
import { numberOf } from "./hero.ts";
import type { Dict } from "./battle.ts";

type Shares = readonly [life: number, attack: number];
const SIGNED: Readonly<Record<number, Shares>> = { 10: [10, 2], 11: [10, 5], 15: [16, 8], 16: [30, 15], 20: [40, 20] };
const SHINING: Readonly<Record<number, Shares>> = { 8: [10, 5], 9: [20, 10], 10: [30, 15] };
const lines = (name: string, shares: Shares | undefined): readonly string[] => (shares ? [name, `HP ${shares[0]}%`, `Công vật lý ${shares[1]}%`, `Công ma pháp ${shares[1]}%`] : []);

export const signedSet = (self: Dict): readonly string[] => lines("Bộ trang bị chữ ký", self.makerActive ? SIGNED[numberOf(self, "qualityType")] : undefined);
export const shiningSet = (self: Dict): readonly string[] => lines("Bộ trang bị lấp lánh", SHINING[numberOf(self, "starType")]);
export const SIGNED_WORDS = "Các trang bị trác việt lam trở lên có cùng chữ ký sẽ có thêm thuộc tính bộ trang bị chữ ký\nToàn trang bị trác việt lam: công tăng 2%, HP tăng 10%\nToàn trang bị hỗn hợp tím: công tăng 5%, HP tăng 10%\nToàn trang bị trác việt tím: công tăng 8%, HP tăng 16%\nToàn trang bị hỗn hợp cam: công tăng 15%, HP tăng 30%\nToàn trang bị trác việt cam: công tăng 20%, HP tăng 40%";
export const SHINING_WORDS = "Trang bị tất cả đều 8 sao trở lên sẽ có thêm thuộc tính của bộ trang bị lấp lánh\nToàn bộ 8 sao: công tăng 5%, HP tăng 10%\nToàn bộ 9 sao: công tăng 10%, HP tăng 20%\nToàn bộ 10 sao: công tăng 15%, HP tăng 30%";
