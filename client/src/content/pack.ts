import type { BagItem, Body, Fighter, ItemKind } from "@protocol";
import pack from "@pack/pack.json";
import texts from "@pack/text.vi.json";

export type TextKey = keyof typeof texts;

interface Profession {
  readonly name: string;
  readonly color: string;
  readonly icon: string;
}

const art = import.meta.glob<string>("@pack/art/*.svg", { query: "?raw", import: "default", eager: true });
const artByName = new Map(Object.entries(art).map(([path, source]) => [path.slice(path.lastIndexOf("/") + 1), source]));
const professions: Readonly<Record<string, Profession>> = pack.professions;
const mapNames: Readonly<Record<string, string>> = pack.maps;
const FALLBACK_PROFESSION: Profession = { name: "?", color: "#6b6257", icon: "icon-pot.svg" };

/** An SVG of the pack as an image address, painted in `color` where the drawing allows it. */
export function artUrl(file: string, color = "#1f1a17"): string {
  const source = artByName.get(file);
  if (!source) throw new Error(`the content pack has no art named ${file}`);
  const painted = source.replaceAll("var(--robe)", color).replaceAll("currentColor", color);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(painted)}`;
}

export function text(key: TextKey, values: Readonly<Record<string, string | number>> = {}): string {
  return texts[key].replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

export function problemText(problem: string): string {
  const key = `problem.${problem}`;
  return text(key in texts ? (key as TextKey) : "problem.other");
}

export const title = pack.title;
export const scenery = pack.scenery;
export const coverUrl = (): string => artUrl(pack.cover);
export const professionIds: readonly number[] = Object.keys(pack.professions).map(Number);
export const professionOf = (id: number): Profession => professions[id] ?? FALLBACK_PROFESSION;
export const bodyUrl = (body: Body, profession: number): string =>
  artUrl(pack.bodies[body] ?? pack.bodies.male, professionOf(profession).color);
export const iconUrl = (profession: number): string =>
  artUrl(professionOf(profession).icon, professionOf(profession).color);
interface Named {
  readonly name: string;
  readonly art: string;
}
const monsters: Readonly<Record<string, Named>> = pack.monsters;
const skillNames: Readonly<Record<string, string>> = pack.skills;
const itemNames: Readonly<Record<ItemKind, Readonly<Record<string, string>>>> = pack.items;

/** Until a monster has its own entry in the pack it borrows one of the stand-ins, always the same one. */
const monsterOf = (id: number): Named =>
  monsters[id] ?? pack.monsterKinds[Math.abs(id) % pack.monsterKinds.length] ?? { name: "?", art: "monster-leaf.svg" };

export const fighterName = (fighter: Fighter): string => fighter.name || monsterOf(fighter.monsterId).name;
export const petUrl = (): string => artUrl(pack.pet);
export const monsterUrl = (monsterId: number): string => artUrl(monsterOf(monsterId).art);
export const skillName = (id: number): string => skillNames[id] ?? text("battle.skillName", { id });
export const itemName = (kind: ItemKind, itemId: number): string =>
  itemNames[kind]?.[itemId] ?? text("bag.item", { kind: pack.itemKinds[kind]?.name ?? "?", id: itemId });
/** What an item gives back, or nothing for items that do not heal. */
export const healText = ({ healsHp, healsMp }: BagItem): string =>
  [
    ...(healsHp > 0 ? [text("item.healsHp", { amount: healsHp })] : []),
    ...(healsMp > 0 ? [text("item.healsMp", { amount: healsMp })] : []),
  ].join(", ");
export const itemUrl = (kind: ItemKind): string => artUrl(pack.itemKinds[kind]?.art ?? "item-material.svg");
export const qualityColor = (quality: number): string =>
  pack.qualityColors[Math.min(Math.max(quality, 0), pack.qualityColors.length - 1)] ?? "#6b6257";
export const mapName = (id: number): string => mapNames[id] ?? text("world.map", { id });
export const groundColor = (mapId: number): string =>
  pack.grounds[Math.abs(mapId) % pack.grounds.length] ?? "#cfd8a4";
