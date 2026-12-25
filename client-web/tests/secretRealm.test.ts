import { describe, expect, it } from "vitest";
import { pauseAfter, settled, walked, walkOf } from "../src/game/secretRealm.ts";

const walk = walkOf({ haveGo: [3, 14, 20], atGridNum: 10, ptSZnum: 7, xySZnum: 2, allSZBuyNum: 5, check: { pt: 1, xy: 0 } }, { flag: true, type: 0 }, { play: false });
describe("the walk in the Secret Realm", () => {
  it("reads the board", () => { expect([...walk.gone]).toEqual([3, 20]); expect([walk.at, walk.plain, walk.lucky, walk.bought, walk.hold, walk.isAuto]).toEqual([10, 7, 2, 5, 0, false]); expect(walk.quiet).toEqual([true, false]); });
  it("uses a place up, but not the ones that stay", () => { expect(walked(walk, 2).gone.has(12)).toBe(true); expect(walked(walk, 4).gone.has(14)).toBe(false); expect(walked({ ...walk, at: 101 }, 6).at).toBe(103); });
  it("starts again after the last chest", () => expect(settled({ ...walk, at: 103 }, { kind: 6, value: 5300 })).toMatchObject({ at: 1, gone: new Set() }));
  it("follows a portal, and waits after a lost fight", () => { expect(settled(walk, { kind: 9, value: 33 }).at).toBe(33); expect(settled(walk, { kind: 7, value: 0 }).hold).toBe(1); expect(settled(walk, { kind: 7, value: 1 }).hold).toBe(0); });
  it("waits longer after a trap", () => expect([pauseAfter(0), pauseAfter(1), pauseAfter(15)]).toEqual([120, 120, 420]));
});
