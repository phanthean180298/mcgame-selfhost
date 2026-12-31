/**
 * The skills of the Knight in the pictures drawn anew for Phan (31 Dec 2026): one clan of swordsmen, six colours, one set of drawn parts.
 * Every picture is a sheet EFF_PLAYER_910xxx. They lie in hiep-si of the art folder with the scripts that made them.
 * Only what is seen is told here. How often a skill strikes, whom it reaches and from where comes from the server.
 */
import type { Effect, Layer } from "./effects.ts";

const drawn = (number: number): string => `2080130910${number}`;
const layer = (number: number, on: Layer["on"], more: Partial<Layer> = {}): Layer => ({ look: drawn(number), on, ...more });
const BEHIND = { under: true } as const;

const MOUNTAIN_SEA: Effect = {
  look: drawn(111), own: drawn(110), heavy: true, blows: [drawn(111), drawn(112), drawn(113)],
  layers: [layer(116, "way", { far: [drawn(126)] }), layer(117, "caster", { under: true, blows: [drawn(117), drawn(118), drawn(119)], far: [drawn(127), drawn(128), drawn(129)] })],
};
const SWEEP: Effect = { look: drawn(120), around: true, layers: [layer(121, "caster", BEHIND), layer(122, "struck")] };
const BLOOD: Effect = { look: drawn(131), own: drawn(130), layers: [layer(132, "back")] };
const SHADOW: Effect = { heavy: true, look: drawn(152), own: drawn(150), ownUnder: true, ownFar: drawn(155), layers: [layer(151, "caster", { under: true, far: [drawn(156)] })] };
const LAST_STAND: Effect = { heavy: true, look: drawn(161), own: drawn(160), layers: [layer(162, "struck", BEHIND), layer(163, "caster")] };
const THUNDER: Effect = { look: drawn(211), layers: [layer(210, "caster"), layer(212, "struck", BEHIND)] };
/** One of these goes with every blow of the chain, by chance (Phan, 31 Dec 2026). */
const LOTUS_STRIKES = [173, 174, 175, 176, 177, 178].map(drawn);

export const KNIGHT: Readonly<Record<string, Effect>> = {
  "bài sơn đảo hải": MOUNTAIN_SEA,
  "hoành tảo thiên quân": SWEEP,
  "huyết mê cuồng sát": BLOOD,
  "ngưng khí quyết": { look: drawn(140) },
  "ám hồn": SHADOW,
  "táng thần": LAST_STAND,
  "hồng liên xung trảm": { look: drawn(170), blows: [170, 171, 168, 169, 172].map(drawn), layers: [layer(173, "struck", { any: LOTUS_STRIKES }), layer(179, "struck", { under: true, final: true })] },
  "thiên ma giải thể": { look: drawn(182), layers: [layer(180, "caster", BEHIND), layer(181, "struck", BEHIND)] },
  "liệt diệm": { look: drawn(192), bullet: drawn(191), aimed: true, layers: [layer(190, "caster")] },
  "ma tính": { look: drawn(200), layers: [layer(201, "struck", BEHIND)] },
  "nộ lôi chiến": THUNDER,
  "áo nghĩa - nộ lôi chiến": THUNDER,
  "cường hóa tinh chuẩn": { look: drawn(220) },
  "linh hồn võ thánh": { look: drawn(231), layers: [layer(230, "caster", BEHIND)] },
  "ngọc thạch thiêu": { look: drawn(240) },
};
/** The awakened skills keep the movement of the plain ones, and each has a sign of its own. */
export const KNIGHT_AWAKENED: Readonly<Record<string, Effect>> = {
  "bài sơn đảo hải": { ...MOUNTAIN_SEA, layers: [...MOUNTAIN_SEA.layers!, layer(114, "struck", { under: true, final: true }), layer(115, "struck", { final: true })] },
  "hoành tảo thiên quân": { ...SWEEP, layers: [...SWEEP.layers!, layer(123, "caster")] },
  "huyết mê cuồng sát": { ...BLOOD, layers: [...BLOOD.layers!, layer(133, "before", BEHIND), layer(134, "struck", BEHIND)] },
  "ám hồn": { ...SHADOW, layers: [...SHADOW.layers!, layer(153, "struck")] },
  "táng thần": { ...LAST_STAND, layers: [...LAST_STAND.layers!, layer(164, "before", BEHIND), layer(165, "caster", BEHIND)] },
  "nộ lôi chiến": { ...THUNDER, layers: [...THUNDER.layers!, layer(213, "caster", BEHIND)] },
};
