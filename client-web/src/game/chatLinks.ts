/** Things, pets and achievements named in the chat. A message carries them as "[@ITT|2003|Sách Phi Hành]", "[@PET|57|Tuyết Hồ|3|0|0]" "[@EQ|2831|Giáp Thánh Hi|4|0|0]" or "[@ACH|12|Tân thủ|8|0|0]", the forms of the original, so players of both clients see them. */
export type ChatLink =
  /** One thing of somebody, by its own number. */
  | { readonly thing: number; readonly equipment: boolean; readonly rank: number; readonly name: string }
  | { readonly equipment: boolean; readonly template: number; readonly name: string }
  | { readonly pet: number; readonly rank: number; readonly name: string }
  | { readonly achievement: number; readonly name: string };
/** A name may have square brackets of its own, as in Lôi Lân Ảnh [Tiến Hóa]. */
const LINK = /\[@(\w{1,8})\|(\d+)\|((?:[^|[\]]|\[[^|[\]]*\])+)(?:\|(\d+))?[^\]]*\]/g;
const KINDS: Readonly<Record<string, boolean>> = { ITT: false, EQT: true };
const OWNED: Readonly<Record<string, boolean>> = { IT: false, EQ: true };

export const shownAs = ({ name }: ChatLink): string => `[${name}]`;
function codeOf(link: ChatLink): string {
  if ("pet" in link) return `[@PET|${link.pet}|${link.name}|${link.rank}|0|0]`;
  if ("thing" in link) return `[@${link.equipment ? "EQ" : "IT"}|${link.thing}|${link.name}|${link.rank}|0|0]`;
  if ("achievement" in link) return `[@ACH|${link.achievement}|${link.name}|8|0|0]`;
  return `[@${link.equipment ? "EQT" : "ITT"}|${link.template}|${link.name}]`;
}
/** In the writing bar only names stand. Their codes take their place when the words are sent: each name once, so that two pets of one name stay two. */
export function withCodes(words: string, links: readonly ChatLink[]): string {
  let [done, rest] = ["", words];
  const left = [...links];
  while (left.length > 0) {
    const next = left.map((link, index) => ({ link, index, at: rest.indexOf(shownAs(link)) })).filter(({ at }) => at >= 0).sort((one, other) => one.at - other.at || one.index - other.index)[0];
    if (!next) break;
    done += rest.slice(0, next.at) + codeOf(next.link);
    rest = rest.slice(next.at + shownAs(next.link).length);
    left.splice(next.index, 1);
  }
  return done + rest;
}
function linkOf(kind: string, id: number, name: string, rank: number): ChatLink | undefined {
  if (kind === "PET") return { pet: id, rank, name };
  if (kind === "ACH") return { achievement: id, name };
  const owned = OWNED[kind];
  if (owned !== undefined) return { thing: id, equipment: owned, rank, name };
  const equipment = KINDS[kind];
  return equipment === undefined ? undefined : { equipment, template: id, name };
}
/** Words and the things between them. Links to other things stay as their name. */
export function partsOf(words: string): readonly (string | ChatLink)[] {
  const parts: (string | ChatLink)[] = [];
  let end = 0;
  for (const found of words.matchAll(LINK)) {
    const [all, kind, id, name, rank] = found as unknown as readonly [string, string, string, string, string | undefined];
    parts.push(words.slice(end, found.index), linkOf(kind.toUpperCase(), Number(id), name, Number(rank ?? 0)) ?? `[${name}]`);
    end = found.index + all.length;
  }
  return [...parts, words.slice(end)].filter((part) => part !== "");
}
/** The server sends every code on as an event link of Flash, in the colour of the thing. This turns it into a code again. */
const EVENT_LINK = /(?:<font color="(#\w{6})">)?<a href="event:L_(\w{1,8})\|(\d+)\|([^"|]*)[^"]*">[^<]*<\/a>(?:<\/font>)?/g;
const COLOURS = ["#FFFFFF", "#00FF00", "#0066FF", "#FF00FF", "#FFFF00", "#FF0000"];
const SIGNS: Readonly<Record<string, string>> = { "&lt;": "<", "&gt;": ">", "&#34;": '"', "&#39;": "'", "&amp;": "&" };
export const codesIn = (words: string): string => words.replace(EVENT_LINK, (_, colour: string | undefined, kind: string, id: string, name: string) =>
  `[@${kind}|${id}|${name.replace(/&(?:lt|gt|amp|#34|#39);/g, (sign) => SIGNS[sign]!)}|${Math.max(0, COLOURS.indexOf((colour ?? "").toUpperCase()))}]`);
