import { describe, expect, it } from "vitest";
import { lineAbout, LOST, pauseAfter, settled, walked, walkOf, WON } from "../src/game/secretRealm.ts";

const walk = walkOf({ haveGo: [3, 14, 20], atGridNum: 10, ptSZnum: 7, xySZnum: 2, allSZBuyNum: 5, check: { pt: 1, xy: 0 } }, { flag: true, type: 0 }, { play: false });
describe("the walk in the Secret Realm", () => {
  it("reads the board", () => { expect([...walk.gone]).toEqual([3, 20]); expect([walk.at, walk.plain, walk.lucky, walk.bought, walk.hold, walk.isAuto]).toEqual([10, 7, 2, 5, 0, false]); expect(walk.quiet).toEqual([true, false]); });
  it("uses a place up, but not the ones that stay", () => { expect(walked(walk, 2).gone.has(12)).toBe(true); expect(walked(walk, 4).gone.has(14)).toBe(false); expect(walked({ ...walk, at: 101 }, 6).at).toBe(103); });
  it("starts again after the last chest", () => expect(settled({ ...walk, at: 103 }, { kind: 6, value: 5300 })).toMatchObject({ at: 1, gone: new Set() }));
  it("follows a portal, and waits after a lost fight", () => { expect(settled(walk, { kind: 9, value: 33 }).at).toBe(33); expect(settled(walk, { kind: 7, value: 0 }).hold).toBe(1); expect(settled(walk, { kind: 7, value: 1 }).hold).toBe(0); });
  it("waits longer after a trap", () => expect([pauseAfter(0), pauseAfter(1), pauseAfter(15)]).toEqual([120, 120, 420]));
});
describe("the list of the automatic walk", () => {
  it("tells a chest in the colour of what was in it", () => expect(lineAbout({ kind: 5, value: 5300 }, "Tẩy Tủy Đan", "blue")).toBe("{#0066FF|Bạn đã mở Bảo rương trung nhận: Tẩy Tủy Đan}"));
  it("counts what was won, and knows a won fight from a lost one", () => { expect(lineAbout({ kind: 10, value: 500 })).toBe("Bạn nhận 500 Ngân Phiếu"); expect([lineAbout({ kind: 7, value: 1 }), lineAbout({ kind: 7, value: 0 })]).toEqual([WON, LOST]); });
  it("says nothing about a stop it does not know", () => expect(lineAbout({ kind: 11, value: 0 })).toBe(""));
});
