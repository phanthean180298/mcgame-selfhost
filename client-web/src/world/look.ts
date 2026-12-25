/** Finds the packed file of a picture number. The tables are those of the original program, cut down to what stands on a map. */
const KINDS: Readonly<Record<string, string>> = { "020": "item/SITEM_", "050": "creature/PC_", "060": "creature/NPC_", "070": "equip/EQUIP_", "080": "effect/EFF_", "100": "bullet/BLT_" };
const GROUPS: Readonly<Record<string, string>> = {
  "010": "", "016": "FLOWER_", "020": "TREE_", "030": "HOUSE_", "040": "SPAWN_", "050": "DESERT_", "060": "FOREST_", "070": "MALE_", "080": "FEMALE_", "090": "FUNC_", "100": "CRE_", "130": "PLAYER_", "200": "NORMAL_",
  "260": "FC1_", "270": "FC2_", "280": "FC3_", "290": "FC4_", "300": "FC5_", "310": "FC6_", "320": "MC1_", "330": "MC2_", "340": "MC3_", "350": "MC4_", "360": "MC5_", "370": "MC6_",
  "110": "WEAPON_", "380": "FLY_", "390": "WING_",
};
export function sheetOf(look: string): string | undefined {
  const [, kind, group, number] = /^\d(\d{3})(\d{3})(\d{6})$/.exec(look) ?? [];
  if (!kind || !group || !(kind in KINDS) || !(group in GROUPS)) return undefined;
  return `${KINDS[kind]}${GROUPS[group]}${number}`;
}
export const portraitOf = (look: string): string | undefined => {
  const name = sheetOf(look);
  return name && `/art/icons/${name}.${look.startsWith("4") ? "png" : "jpg"}`;
};
