/** The people, creatures and pets on a map, as the server tells about them. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { wornOf, type WornTitles } from "./titles.ts";
import { decorationsOf, gearOf, type Gear, type Shown } from "./worn.ts";

export interface Someone {
  readonly id: string; readonly name: string; readonly look: string; readonly x: number; readonly y: number; readonly dir: number; readonly level?: number;
  /** The hue the server tells, and the numbers in the tables of people and creatures, where the other colours stand. */
  readonly hue?: number; readonly person?: string; readonly creature?: string;
  /** Only of players: the colour of the class figure, and that figure, for a costume without pictures. */
  readonly dye?: number; readonly own?: string;
  /** The pet that walks behind a player. */
  readonly pet?: Someone;
  /** The look of the animal a player rides. */
  readonly ride?: string;
  readonly grouped?: boolean;
  /** Leads a group. */
  readonly leads?: boolean;
  readonly titles?: WornTitles;
  readonly gear?: Gear;
  readonly shown?: readonly Shown[];
  readonly flies?: boolean;
  /** A building or a place for one: nobody speaks to it, and it throws no shadow. The place lies on the ground under the people. */
  readonly still?: "house" | "ground";
}

/** Costumes and changed figures keep their own colours: only the figures of the classes are dyed. */
const CLASS_FIGURE = /^2050/;
export const dyeOn = (look: string, dye: number): number => (CLASS_FIGURE.test(look) ? dye : 0);
/** The number of the figure of each class, from class 1 on. */
const FIGURES = [1, 6, 2, 5, 3, 4];
function figureOf(kind: number, isWoman: boolean): string | undefined {
  const figure = FIGURES[kind - 1];
  return figure === undefined ? undefined : `${isWoman ? "2050080" : "2050070"}${String(figure).padStart(6, "0")}`;
}
/** Only players have a class. A costume stands before the figure of the class, as in the original. */
export const someone = (value: Value, id: string): Someone => {
  const about = dict(value);
  const [isPlayer, isDressed, dye] = [about.classId !== undefined, Number(about.dressResCode ?? 0) > 0, Number(about.colorCode) || 0];
  const own = isPlayer ? figureOf(Number(about.classId), Number(about.gender) === 1) : undefined;
  const look = String((isDressed ? about.dressResCode : about.resCode) ?? "");
  return {
    id, name: String(about.name ?? ""), look, x: Number(about.posX ?? about.x ?? 0), y: Number(about.posY ?? about.y ?? 0),
    dir: Number(about.posDir ?? 0), level: about.level === undefined ? undefined : Number(about.level),
    ...(about.colorCode === undefined ? {} : isPlayer ? { hue: dyeOn(look, dye), dye } : { hue: dye }),
    ...(own ? { own } : {}),
    ...(Number(about.mountResCode ?? 0) > 0 ? { ride: String(about.mountResCode) } : {}),
    ...(wornOf(value) ? { titles: wornOf(value)! } : {}),
    gear: gearOf(value), ...(about.decoInfo === undefined ? {} : { shown: decorationsOf(about.decoInfo) }), ...(about.isFlying === true ? { flies: true } : {}),
    ...(about.inGroup === true ? { grouped: true } : {}),
    ...(about.isLeader === true ? { leads: true } : {}),
    ...(about.nid === undefined ? {} : { person: String(about.nid) }),
    ...(dict(about.showPetObj).resCode === undefined ? {} : { pet: someone(about.showPetObj!, `pet${id}`) }),
  };
};
export const someonesPet = (value: Value | undefined, owner: string): Someone | undefined => (dict(value).resCode === undefined ? undefined : someone(value!, `pet${owner}`));
