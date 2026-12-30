/**
 * The high bosses of the handbook (STCC) and their helpers keep the pictures of the original: the owner found the redrawn ones too plain (30 December 2026).
 * Who stands in those fights is in internal/application/combat/handbook_lineup.go. A picture shared with other monsters is the original for them too.
 * The redrawn files stay in the art folder. Take a name out of these lists and run `pnpm pictures redrawn` to use it again.
 */
const FIGURES = new Set([
  "NPC_CRE_000019", "NPC_CRE_000047", "NPC_CRE_000049", "NPC_CRE_000052", "NPC_CRE_000055", "NPC_CRE_001059", "NPC_CRE_001082", "NPC_CRE_001095",
  "NPC_CRE_001096", "NPC_CRE_001097", "NPC_CRE_001098", "NPC_CRE_001102", "NPC_CRE_001108", "NPC_FUNC_100059", "NPC_FUNC_100088", "NPC_FUNC_100096",
].map((name) => `creature/${name}`));

/** Portraits, also of those whose figure was never redrawn. */
export const ORIGINAL_PORTRAITS: readonly string[] = [
  "000019", "000030", "000040", "000047", "000049", "000052", "000055", "001059", "001082", "001088", "001095", "001096", "001097", "001098", "001102", "001104", "001108", "200003",
].map((number) => `NPC_CRE_${number}.jpg`);

/** Takes the name of a sheet or of one of its files, such as creature/NPC_CRE_001059.0.small.webp. */
export const keepsOriginal = (sheet: string): boolean => FIGURES.has(sheet.split(".")[0]!);
