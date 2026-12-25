/** Things named in the chat. A message carries them as "[@ITT|2003|Sách Phi Hành]", the form of the original, so players of both clients see them. */
export interface ChatLink { readonly equipment: boolean; readonly template: number; readonly name: string }
const LINK = /\[@(\w{1,8})\|(\d+)\|([^|\]]+)[^\]]*\]/g;
const KINDS: Readonly<Record<string, boolean>> = { ITT: false, EQT: true };

export const shownAs = ({ name }: ChatLink): string => `[${name}]`;
const codeOf = ({ equipment, template, name }: ChatLink): string => `[@${equipment ? "EQT" : "ITT"}|${template}|${name}]`;
/** In the writing bar only names stand. Their codes take their place when the words are sent. */
export const withCodes = (words: string, links: readonly ChatLink[]): string => links.reduce((all, link) => all.replaceAll(shownAs(link), () => codeOf(link)), words);
/** Words and the things between them. Links to other things than items stay as their name. */
export function partsOf(words: string): readonly (string | ChatLink)[] {
  const parts: (string | ChatLink)[] = [];
  let end = 0;
  for (const found of words.matchAll(LINK)) {
    const [all, kind, id, name] = found as unknown as readonly [string, string, string, string];
    const equipment = KINDS[kind.toUpperCase()];
    parts.push(words.slice(end, found.index), equipment === undefined ? `[${name}]` : { equipment, template: Number(id), name });
    end = found.index + all.length;
  }
  return [...parts, words.slice(end)].filter((part) => part !== "");
}
