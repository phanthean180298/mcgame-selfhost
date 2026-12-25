/** The tip of a pet in the places of the original (TipCre.as, 259 x 328). The mouse cannot press inside a tip, so the three pages of skills stand under each other, as many as are filled. */
import "./petTip.css";
import { BEASTS, type Guard } from "../game/petGuard.ts";
import { numberOf } from "../game/hero.ts";
import { growthRank, idOf, looksOf, nameOf, numbersOf, skillPlaces, starGrowth, talentsOf, type Pet } from "../game/pets.ts";
import { number, skillRow, tipNames } from "./data.ts";
import { at, make } from "./dom.ts";
import { Figure } from "./figure.ts";
import { petStars } from "./petStars.ts";
import { portraitOf } from "../world/look.ts";
import { talentPentagon } from "./talentStar.ts";

const [WIDTH, TALL] = [259, 328];
const [PAGE, ROW] = [5, 37];
const SKILLS_LEFT = [65, 102, 139, 177, 215] as const;
const SKILLS_TOP = 285;
const LEFT = [["Cấp", "level", 65], ["Thân", "close", 80], ["Mệnh", "life", 96], ["Điểm", "attLastPoint", 111]] as const;
const SPENT = [["attStrength", 201], ["attAgility", 217], ["attStamina", 232], ["attIntelligence", 245], ["attEnergy", 261]] as const;
const HEADS = 181;
/** The feet of the figure stand at 177, 162. */
const DOLL = { left: 122, top: 54, width: 110, height: 120 } as const;
const QUALITIES = ["common", "green", "blue", "purple", "orange"] as const;
const TOO_STRONG = 5;
const hundredths = (value: number): string => String(Math.round(value * 100) / 100);
const words = (text: string, left: number, top: number, width?: number, look = ""): HTMLElement => at(make("span", look, text), left, top, width);

function catching(pet: Pet, level: number): string {
  if (numberOf(looksOf(pet), "catchable") === 0) return "Không thể bắt";
  return numberOf(pet, "level") - level >= TOO_STRONG ? "Độ khó bắt" : "";
}
function guardName(pet: Pet, guard: Guard | undefined): string {
  const place = [...(guard?.pets ?? [])].find(([, id]) => id === idOf(pet))?.[0];
  return place === undefined ? "" : BEASTS[Math.floor(place / 10)] ?? "";
}
async function skills(pet: Pet): Promise<{ readonly parts: readonly HTMLElement[]; readonly pages: number }> {
  const places = skillPlaces(pet);
  const pages = Math.max(1, Math.ceil((places.findLastIndex((id) => id > 0) + 1) / PAGE));
  const rows = await Promise.all(places.slice(0, pages * PAGE).map((id) => (id > 0 ? skillRow(id) : undefined)));
  const slots = rows.map((row, index) => at(make("i", "slot", ...(row?.[1] ? [Object.assign(make("img"), { src: `/art/icons/${row[1]}`, alt: row[0] })] : [])), SKILLS_LEFT[index % PAGE]!, SKILLS_TOP + ROW * Math.floor(index / PAGE), 34, 34));
  return { parts: [words("Kỹ năng", 9, SKILLS_TOP + 9, 52, "lead"), ...slots], pages };
}

/** A pet with the number 0 has not been given yet: its talents may still be a fifth more or less. `level` is that of the character, for the needs that are not met. */
export async function drawPetTip(pet: Pet, level: number, guard?: Guard): Promise<HTMLElement> {
  const [names, learned] = [await tipNames(), await skills(pet)];
  const about = numbersOf(pet);
  const looks = looksOf(pet);
  const stars = numberOf(about, "upgradeNum");
  const added = (Number(about.growRateAdd) || 0) + starGrowth(stars);
  const talents = talentsOf({ ...about, growRateAdd: added });
  const [element, needed, isLocked] = [numberOf(pet, "element"), numberOf(looks, "useLv"), numberOf(pet, "binded") > 0];
  const isSample = idOf(pet) === 0;
  const name = words(nameOf(pet) || `Pet ${idOf(pet)}`, 56, 9, 195, "name");
  name.dataset.quality = QUALITIES[growthRank(Number(pet.growRate) || 0)]!;
  const figure = new Figure(DOLL.width, DOLL.height);
  figure.show(String(looks.resCode ?? ""), numberOf(pet, "colorCode") || numberOf(looks, "colorCode"));
  const kind = words(names.elements[element] ?? "", 44, 128, 50);
  kind.style.color = names.elementColors[element] ?? "";
  const box = make("section", "pet-tip",
    at(Object.assign(make("img", "face"), { src: portraitOf(String(looks.iconCode ?? "")) ?? "", alt: "" }), 3, 3, 50, 50),
    ...(needed > 0 ? [words(`Cấp độ mang theo: ${needed}`, 56, -3, 195, level < needed ? "carry bad" : "carry")] : []),
    name, words(isLocked ? "Đã khóa" : "Chưa khóa", 56, 27, 64, "lock"), words(guardName(pet, guard), 122, 27, 130, "guard"),
    ...(isSample ? [] : [at(petStars(stars), 100, 47, 131, 10)]), at(figure.view, DOLL.left, DOLL.top),
    ...LEFT.flatMap(([title, key, top]) => [words(title, 9, top, 34, "lead"), words(isSample ? "" : number.format(numberOf(about, key)), 44, top, 60)]),
    words("N.tố", 9, 128, 34, "lead"), kind, words(names.petClasses[numberOf(looks, "classId")] ?? "", 13, 144, 100), words(catching(pet, level), 12, 159, 100, "bad"),
    words("Điểm", 55, HEADS, 45, "lead middle"), words("Tư chất", 102, HEADS, 60, "lead middle"),
    ...SPENT.flatMap(([key, top], index) => [words(talents[index]!.name, 13, top, 42, "lead"), words(isSample ? "" : number.format(numberOf(about, key)), 55, top, 45, "middle")]),
    ...talents.map(({ own, final }, index) => words(isSample ? `${own}±20%` : number.format(final), 102, SPENT[index]![1], 60, "middle")),
    words(`${hundredths(Number(about.growRate) || 0)}${isSample ? "" : `+${hundredths(added)}`}`, 164, 171, 78, "growth middle"),
    at(talentPentagon(talents), 154, 181, 100, 103), ...learned.parts);
  Object.assign(box.style, { width: `${WIDTH}px`, height: `${TALL + ROW * (learned.pages - 1)}px` });
  return box;
}
