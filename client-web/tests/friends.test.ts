import { describe, expect, it } from "vitest";
import { BLACK, contactsOf, ENEMY, FRIEND, Friends, isNear, problemOf, relationsOf, teacherOf, teamOf } from "../src/game/friends.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

const ALL: Value = {
  4: { id: 4, otherId: 40, name: "Bốn", type: FRIEND, num: 9, data: null },
  5: { id: 5, otherId: 50, name: "Năm", type: FRIEND, num: 2, data: { exp: 1, level: 33, classId: 2 } },
  6: { id: 6, otherId: 60, name: "Sáu", type: BLACK, num: 0, data: null },
};
describe("the people one knows", () => {
  it("puts friends who are here first", () => {
    expect(relationsOf(ALL).map(({ name, online, level }) => [name, online, level])).toEqual([["Năm", true, 33], ["Bốn", false, 0], ["Sáu", false, 0]]);
  });
  it("keeps the rules of the lists", () => {
    const all = relationsOf(ALL);
    expect(problemOf("Sáu", FRIEND, all)).toMatch(/danh sách đen/);
    expect(problemOf("Bốn", BLACK, all)).toMatch(/danh sách bạn bè/);
    expect(problemOf("Bốn", FRIEND, all)).toBe("Bạn bè đã tồn tại!");
    expect(problemOf("Bốn", ENEMY, all)).toBeUndefined();
  });
  it("finds a teacher in what the server keeps about the player", () => {
    expect(teacherOf({ ti: "-1", ll: "0|0" })).toBeUndefined();
    expect(teacherOf({ ti: "7", tn: "Thầy", ll: "45|900" })).toEqual({ id: "7", name: "Thầy", told: 45 });
  });
  it("lists the people of the last whispers, the newest first", () => {
    const said = [{ room: "whisper", who: "An nói với bạn", person: "7" }, { room: "world", who: "Bình" }, { room: "whisper", who: "Bạn nói với Chi" }, { room: "whisper", who: "Bạn nói với An", person: "7" }];
    expect(contactsOf(said)).toEqual([{ id: "7", name: "An" }, { id: "", name: "Chi" }]);
  });
  it("becomes a student only after saying yes", () => {
    const heard = new Map<string, (value: Value) => void>();
    const [asked, questions]: [Value[][], (() => void)[]] = [[], []];
    const session = { self: {}, notes: 0, listen: (call: string, act: (value: Value) => void) => heard.set(call, act), ask: async (...parts: Value[]) => { asked.push(parts); return {}; }, askQuiet: async (...parts: Value[]) => void asked.push(parts) };
    const friends = new Friends(session as unknown as Session, { tell: () => undefined, ask: (_, __, done) => questions.push(done) });
    heard.get("onFindStudent")!({ t: 2, i: 7, n: "Thầy" });
    expect(asked).toEqual([]);
    questions[0]!();
    expect(asked).toEqual([["acceptTeacher", 7]]);
    heard.get("onMakeTS")!({ t: 2, i: 7, n: "Thầy", l: 20 });
    expect(friends.teacher?.name).toBe("Thầy");
  });
  it("tells where the leader of a group stands", () => {
    const answer = { leaderId: 7, leaderName: "An", leaderLevel: 40, members: [7, 8] };
    expect(teamOf(answer)).toEqual({ leader: "7", name: "An", level: 40, count: 2 });
    expect(teamOf({ ...answer, line: 0, posX: 1239, posY: 455 })).toMatchObject({ line: 1, spot: [123, 45] });
    expect([isNear([0, 0], [30, 0]), isNear([0, 0], [30, 1]), isNear(undefined, [99, 99])]).toEqual([true, false, true]);
  });
});
