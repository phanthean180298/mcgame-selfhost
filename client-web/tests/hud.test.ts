import { expect, test } from "vitest";
import { AURA_CHANGES, inOrder, lasts, leftOf, ofTitle } from "../src/game/auras.ts";
import { keep, saidOf, whisperIn, whisperOf } from "../src/game/chat.ts";
import { netState } from "../src/game/net.ts";
import { strengthened, talentsOf } from "../src/game/pets.ts";
import { flowing } from "../src/ui/itemView.ts";
import { nextRow, quickAt, settingsFor } from "../src/game/quick.ts";

test("a message shows its channel, its writer and no HTML", () => {
  expect(saidOf({ name: "An", channelId: 1, msg: "<b>chào</b> /smile" })).toEqual({ room: "world", who: "An", words: "chào /smile" });
  expect(whisperOf({ text: "ê", sourceId: 5, sourceName: "An", targetName: "Bình" }, "5").who).toBe("Bạn nói với Bình");
});
test("empty lines are not kept and old lines go", () => {
  const line = { room: "system", who: "", words: "x" } as const;
  expect(keep([], { ...line, words: "" })).toEqual([]);
  expect(keep(Array.from({ length: 200 }, () => line), line)).toHaveLength(200);
});
test("a whisper needs a name and words", () => {
  expect(whisperIn("/w An chào bạn")).toBe("An chào bạn");
  expect(whisperIn("/w An")).toBeUndefined();
  expect(whisperIn("chào")).toBeUndefined();
});
test("effects come, change and go", () => {
  const all = AURA_CHANGES.initLongBuff!(new Map(), { 3: { id: 3, bid: 40, type: 1, battleLeft: 9 } });
  expect(leftOf(all.get(3)!, 0)).toBe("còn 9 trận");
  const more = AURA_CHANGES.upLongBuff!(all, { id: 4, bid: 41, type: 2, ineffectiveTime: 5_400_000 });
  expect(leftOf(more.get(4)!, 0)).toBe("còn 1 giờ 30 phút");
  expect(AURA_CHANGES.delBuff!(more, 3).size).toBe(1);
});
test("a changed figure brings its own name and words", () => {
  const all = AURA_CHANGES.upLongBuff!(new Map(), { id: 2_000_000_000, bid: 2730, type: 2, ineffectiveTime: 60_000, name: "Biến hình", desc: "Do dùng Thẻ Bí Đỏ." });
  expect(all.get(2_000_000_000)).toMatchObject({ until: 60_000, own: { name: "Biến hình", words: "Do dùng Thẻ Bí Đỏ." } });
});
test("the worn title is state 0 and comes and goes with the title", () => {
  const worn = AURA_CHANGES.upLongBuff!(new Map(), { id: 0, bid: 546, type: 3 });
  expect(ofTitle(worn.get(0)!)).toBe(true);
  expect(ofTitle({ id: 2_000_000_000, state: 2730 })).toBe(false);
  expect(AURA_CHANGES.delBuff!(worn, 0).size).toBe(0);
  expect(AURA_CHANGES.upLongBuff!(new Map(), null).size).toBe(0);
  expect(lasts({ id: 2_100_000_152, state: 2105, until: 5 }, 6)).toBe(false);
});
test("medicine and books stand before the states of titles, and what has ended is left out", () => {
  const all = [{ id: 0, state: 546 }, { id: 7, state: 40, fights: 3 }, { id: 9, state: 41, until: 1 }, { id: 2_100_000_152, state: 2105 }, { id: 2_000_000_000, state: 2730 }];
  expect(inOrder(all, 5).map(({ id }) => id)).toEqual([7, 2_000_000_000, 0, 2_100_000_152]);
});
test("quick places use the settings of the original", () => {
  expect(quickAt({ st3: 52, sid3: 100 }, 3)).toEqual({ kind: "skill", id: 100 });
  expect(quickAt({ st3: 29, sid3: 0 }, 3)).toBeUndefined();
  expect(settingsFor(12, { kind: "item", id: 1 })).toEqual([["st12", 29], ["sid12", 1]]);
  expect(settingsFor(12, undefined)).toEqual([["sid12", 0]]);
  expect(nextRow(0, -1)).toBe(2);
});
test("the talents of a pet count with their growth, as in the original", () => {
  const [strength, agility] = talentsOf({ growRate: 1.5, growRateAdd: 0.5, aptStrength: 100, aptStrengthEvolution: 20, aptStrengthEx: 5 });
  expect(strength).toEqual({ name: "Lực", own: 120, grown: 20, more: 5, final: 250 });
  expect(agility!.final).toBe(0);
});
test("line breaks inside a sentence of the game are left out", () => {
  expect(flowing("giúp cho \\ncác xạ thủ.\\nHết")).toBe("giúp cho các xạ thủ.\nHết");
});
test("the delay has the limits and words of the original", () => {
  expect([20, 100, 101, 500, 501].map((delay) => netState(delay).name)).toEqual(["Rất tốt", "Tốt", "Bình Thường", "Yếu", "Rất yếu"]);
});

test("the stars from the ninth on add to the growth of a pet, as the tip of the original reckons", () => {
  const added = (stars: number): number => Math.round(strengthened({ upgradeNum: stars, growRateAdd: stars * 0.13 }) * 100) / 100;
  expect([8, 9, 10, 11, 12].map(added)).toEqual([1.04, 1.27, 1.6, 1.78, 1.96]);
});
