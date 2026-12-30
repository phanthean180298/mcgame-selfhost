/** The page "Thông tin" of a pet without its skills and gear, in the places of the original: stars, the shape with five corners, and the talents as they are and as they count. */
import { numberOf } from "../game/hero.ts";
import { strengthened, talentsOf, type Pet } from "../game/pets.ts";
import { fill, line, shown, type Spot } from "./exact.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";
import { petStars } from "./petStars.ts";
import { talentStar } from "./talentStar.ts";

const ROWS = [245, 266, 288, 310, 332] as const;
const [NAME, FIELD, WIDE, MORE, FINAL] = [18, 84, 134, 123, 159] as const;
const TOLD = [
  "Lực：ảnh hưởng đến Công Vật Lý và Chính Xác", "Xảo：ảnh hưởng đến Tốc Độ, Né Tránh và Chính Xác", "Nhẫn：ảnh hưởng đến HP và Thủ Vật Lý",
  "Trí：ảnh hưởng đến Công Ma Pháp, MP và Thủ Ma Pháp", "Thần：ảnh hưởng đến Công Ma Pháp, MP và Thủ Ma Pháp",
] as const;
const GROWTH = "Hệ số phẩm chất：chủ yếu ảnh hưởng đến sức mạnh của Pet sau mỗi lần thăng cấp";
const RED = "#ff5a4a";
const hundredths = (value: unknown): string => String(Math.round((Number(value ?? 0) || 0) * 100) / 100);

const name = (words: string, y: number, told: string): HTMLElement => { const one = hint(line(words, [NAME, y, 66, 18]), told); one.classList.add("name"); return one; };
const field = (words: string, y: number, told: string): HTMLElement => { const one = hint(shown([FIELD, y, WIDE, 18], "left"), told); fill(one, words, MORE - FIELD); return one; };
/** Words that lie over the field. */
const over = (words: string, place: Spot, told: string, color?: string): HTMLElement => { const one = hint(line(words, place, color ? { color } : {}), told); one.classList.add("name"); if (color) one.style.color = color; return one; };

export function petTalents(about: Pet): readonly HTMLElement[] {
  const added = strengthened(about);
  const talents = talentsOf({ ...about, growRateAdd: added });
  return [
    at(petStars(numberOf(about, "upgradeNum")), 28, 36, 131), at(talentStar(talents), 24, 52, 140, 150),
    name("Phẩm chất", 223, GROWTH), field(hundredths(about.growRate), 223, "Hệ số cơ bản"), over(`+  ${hundredths(added)}`, [FINAL, 223, 58, 18], "Hệ số cường hóa"),
    ...talents.flatMap((talent, index) => {
      const y = ROWS[index]!;
      return [
        name(talent.name, y, TOLD[index]!), field(String(talent.own), y, `Tư chất cơ bản:${talent.own - talent.grown} Tư Chất Vũ Hóa:${talent.grown}`),
        over(`+${talent.more}`, [MORE, y, 36, 18], `Tư chất ảo hóa:${talent.more}`, RED), over(`=> ${talent.final}`, [FINAL, y, 58, 18], `Tư chất cuối:${talent.final}`),
      ];
    }),
  ];
}
