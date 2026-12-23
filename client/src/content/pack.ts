import type { Body } from "@protocol";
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
export const mapName = (id: number): string => mapNames[id] ?? text("world.map", { id });
export const groundColor = (mapId: number): string =>
  pack.grounds[Math.abs(mapId) % pack.grounds.length] ?? "#cfd8a4";
