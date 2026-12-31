/**
 * The skills of the Marksman in the pictures drawn anew for Phan (31 Dec 2026): a cold killer with a magic gun, the eye of a crow in a broken
 * aiming ring, straight lines and one colour for each element. Every picture is a sheet EFF_PLAYER_920xxx. They lie in xa-thu of the art folder
 * with the scripts that made them. Only what is seen is told here. Whom a skill reaches, from where and how hard comes from the server.
 * The hundreds of a number are the element: 1 Quang, 2 Ám, 3 Phong, 4 Địa, 5 Thủy, 6 Hỏa, and 7 for the skills that help.
 */
import type { Effect, Layer, Shot } from "./effects.ts";

type ByElement = Readonly<Record<number, Effect>>;
const ELEMENTS = [1, 2, 3, 4, 5, 6] as const;
const drawn = (number: number): string => `2080130920${number}`;
const layer = (number: number, on: Layer["on"], under = false): Layer => ({ look: drawn(number), on, ...(under ? { under } : {}) });
const each = (number: number): NonNullable<Shot["before"]>[number] => ({ look: drawn(number) });
const middle = (number: number, more: { readonly under?: boolean; readonly sky?: boolean } = {}): NonNullable<Shot["before"]>[number] => ({ look: drawn(number), middle: true, ...more });
const UNDER = { under: true } as const;
const SKY = { sky: true } as const;

/** The parts that every skill of one element shares. */
const line = (element: number): string => drawn(element * 100);
const flash = (element: number): string => drawn(element * 100 + 1);
const bolt = (element: number): string => drawn(element * 100 + 2);
const lock = (element: number): string => drawn(element * 100 + 3);
const crow = (element: number): string => drawn(element * 100 + 6);
const threeRings = (element: number): string => drawn(element * 100 + 7);
const all = (make: (element: number) => Effect): ByElement => Object.fromEntries(ELEMENTS.map((element) => [element, make(element)]));
const more = (effect: Effect, shot: Partial<Shot>, layers: readonly Layer[] = []): Effect => ({ ...effect, shot: { ...effect.shot!, ...shot }, layers: [...(effect.layers ?? []), ...layers] });

const FEATHER: ByElement = all((element) => ({ look: drawn(element * 100 + 4), bullet: bolt(element), aimed: true, shot: { goal: "each", flash: flash(element), line: line(element), lock: lock(element) } }));
const PIERCE: ByElement = all((element) => ({ look: drawn(element * 100 + 5), bullet: bolt(element), aimed: true, shot: { goal: "through", flash: flash(element), line: line(element) } }));
const ICE: Effect = { look: drawn(511), bullet: drawn(510), aimed: true, shot: { goal: "each", flash: flash(5), line: line(5), lock: lock(5) } };
const BLAZE: Effect = { look: drawn(611), bullet: drawn(610), aimed: true, heavy: true, shot: { goal: "main", flash: flash(6), line: line(6), lock: lock(6), after: [middle(613, UNDER), middle(612)] } };
const STONE: Effect = { look: drawn(411), bullet: bolt(4), aimed: true, heavy: true, layers: [layer(413, "struck", true)], shot: { goal: "sky", flash: flash(4), before: [each(410)] } };
const GALE: Effect = { look: drawn(312), bullet: drawn(310), aimed: true, heavy: true, shot: { goal: "main", flash: flash(3), line: line(3), lock: lock(3), after: [middle(311)] } };
const SEA: Effect = { look: drawn(523), bullet: bolt(5), aimed: true, heavy: true, shot: { goal: "middle", dark: true, flash: flash(5), line: line(5), before: [middle(521)], after: [middle(522)] } };
const INFERNO: Effect = { look: drawn(624), bullet: drawn(620), aimed: true, heavy: true, shot: { goal: "middle", dark: true, flash: flash(6), line: line(6), before: [middle(621, UNDER)], after: [middle(622, UNDER), middle(623)] } };
const CLOUDS: Effect = { look: drawn(322), bullet: bolt(3), aimed: true, heavy: true, shot: { goal: "sky", dark: true, flash: flash(3), before: [middle(320, SKY)], after: [middle(321, SKY)] } };
const SPIKES: Effect = { look: drawn(424), bullet: bolt(4), aimed: true, heavy: true, shot: { goal: "middle", dark: true, flash: flash(4), line: line(4), before: [middle(421, UNDER)], after: [middle(422, UNDER), middle(423)] } };
const stars = (element: number): Effect => ({ look: drawn(element * 100 + 32), bullet: bolt(element), aimed: true, heavy: true, shot: { goal: "sky", dark: true, flash: flash(element), before: [middle(element * 100 + 30, SKY), each(element * 100 + 33)], after: [middle(element * 100 + 31, SKY)] } });
/** The array of stars opens into an eye that looks down. */
const watching = (element: number): Effect => more(stars(element), { before: [middle(element * 100 + 34, SKY), each(element * 100 + 33)], after: [middle(element * 100 + 35, SKY)] });

const SHOTS: Readonly<Record<string, ByElement>> = {
  "phi vũ": FEATHER,
  "nguyên tố xung kích": PIERCE,
  "băng trùy": { 5: ICE },
  "viêm bạo": { 6: BLAZE },
  "vẫn thạch": { 4: STONE },
  "cuồng phong đạn": { 3: GALE },
  "đại địa chi nộ": { 4: SPIKES },
  "hải vương hống": { 5: SEA },
  "nộ hỏa xung thiên": { 6: INFERNO },
  "vân phong biến chuyển": { 3: CLOUDS },
  "tinh hà chấn động": { 1: stars(1), 2: stars(2) },
};
/** The awakened skills keep what the plain ones show, and each has a sign of its own. */
const AWAKENED: Readonly<Record<string, ByElement>> = {
  "phi vũ": all((element) => ({ ...more(FEATHER[element]!, { lock: threeRings(element) }, [layer(element * 100 + 8, "struck")]), bullet: crow(element) })),
  "băng trùy": { 5: more(ICE, {}, [layer(512, "struck", true)]) },
  "viêm bạo": { 6: more(BLAZE, { before: [each(614)], after: [...BLAZE.shot!.after!, middle(615)] }) },
  "vẫn thạch": { 4: more(STONE, { before: [middle(414, SKY), each(412)], after: [middle(415, SKY)] }) },
  "cuồng phong đạn": { 3: more(GALE, { after: [middle(314), ...GALE.shot!.after!] }) },
  "đại địa chi nộ": { 4: more(SPIKES, {}, [layer(425, "struck", true), layer(426, "struck")]) },
  "hải vương hống": { 5: more(SEA, { before: [middle(524)], after: [middle(525)] }) },
  "nộ hỏa xung thiên": { 6: more(INFERNO, { after: [middle(622, UNDER), middle(625)] }) },
  "vân phong biến chuyển": { 3: more(CLOUDS, { after: [...CLOUDS.shot!.after!, middle(323)] }) },
  "tinh hà chấn động": { 1: watching(1), 2: watching(2) },
};
const CLEAR_MIND: Effect = { look: drawn(701), layers: [layer(700, "caster", true)] };
/** The skills that help are cast without a shot. */
const HELP: Readonly<Record<string, Effect>> = {
  "linh năng minh mẫn": CLEAR_MIND,
  "áo nghĩa - linh năng minh mẫn": CLEAR_MIND,
  "thần hộ mệnh": { look: drawn(711), layers: [layer(710, "struck", true)] },
  "nguyên tố tịnh hóa": { look: drawn(721), layers: [layer(720, "struck", true)] },
  "ly tử ngoại xác": { look: drawn(730) },
  "vô tận thiên khung": { look: drawn(740) },
};
/** The server tells the element beside the name. Without it nothing is known of a shot. */
export const archerEffect = (name: string, element: number, awakened = false): Effect | undefined => (awakened ? AWAKENED[name]?.[element] : undefined) ?? SHOTS[name]?.[element] ?? HELP[name];
const every = (table: Readonly<Record<string, ByElement>>): readonly (readonly [string, Effect])[] => Object.entries(table).flatMap(([name, ones]) => Object.values(ones).map((effect) => [name, effect] as const));
export const ARCHER = { shots: every(SHOTS), awakened: every(AWAKENED), help: Object.entries(HELP) } as const;
