/** The box over a map of the world, after TipMap.as: name, level, kind, words and the monsters there. The original shows only their pictures; name and level stand below them, because this box cannot be pointed at. */
import "./mapTip.css";
import { levelsOf, type MapTip } from "../game/mapTips.ts";
import { portraitOf } from "../world/look.ts";
import { mapTips } from "./data.ts";
import { make } from "./dom.ts";

/** The original has four places, so a fifth monster is not told. */
const PLACES = 4;

export async function mapTip(map: number, name: string): Promise<HTMLElement | undefined> {
  const about = (await mapTips())[map];
  return about && draw(about, name);
}
function draw({ level, safe, info, roamers }: MapTip, name: string): HTMLElement {
  const monsters = roamers.slice(0, PLACES).map((one) => make("li", "", Object.assign(make("img"), { src: portraitOf(one.look) ?? "", alt: "", width: 50, height: 50 }), make("b", "", one.name), make("small", "", levelsOf(one))));
  return make("div", "map-tip", make("h3", "", name),
    make("p", "map-tip-kind", make("span", "", `Cấp độ tối thiểu: ${level}`), make("em", "", safe ? "An toàn" : "Hoang dã")),
    ...(info ? [make("p", "map-tip-info", info)] : []), ...(monsters.length ? [make("ul", "", ...monsters)] : []));
}
