import { describe, expect, it } from "vitest";
import { choicesOn, membersOf, namesIn, Party, staying } from "../src/game/group.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";
import { someone } from "../src/game/people.ts";
import { swingAt } from "../src/world/leaderFlag.ts";
import { followsIn, pairsOf, withLine, without } from "../src/world/lines.ts";

const list = (...ids: readonly number[]): Value => ({ head: ids.reduceRight<Value>((next, obj) => ({ obj, ...(next === null ? {} : { next }) }), null), len: ids.length });
const person = (id: number, map = 1): Value => ({ id, name: `P${id}`, level: id * 10, classId: 1, posMapId: map });
const joined = (ids: readonly number[], maps: Readonly<Record<number, number>> = {}, away: Value = {}): Value => ({ groupCharactorList: Object.fromEntries(ids.map((id) => [id, person(id, maps[id])])), groupAKFCidList: away, mList: list(...ids) });

function start(me: string) {
  const heard = new Map<string, (value: Value) => void>();
  const [asked, told, questions, lines]: [Value[][], string[], (() => void)[], (readonly string[])[]] = [[], [], [], []];
  const companies: (readonly string[])[] = [];
  const session = { me, notes: 0, settings: {}, listen: (call: string, act: (value: Value) => void) => heard.set(call, act), ask: async (...parts: Value[]) => { asked.push(parts); return {}; } };
  const party = new Party(session as unknown as Session, { tell: (words) => told.push(words), ask: (_, __, done) => questions.push(done), line: (ids) => lines.push(ids), scatter: () => undefined, company: (ids) => companies.push(ids) });
  return { party, asked, told, questions, lines, companies, say: (call: string, value: Value) => heard.get(call)!(value) };
}

describe("the group", () => {
  it("reads the links of the original with the leader first", () => {
    expect(namesIn(list(7, 3, 5))).toEqual(["7", "3", "5"]);
    expect(namesIn(undefined)).toEqual([]);
    expect(membersOf(joined([7, 3], {}, { 3: 3 }) as never).map(({ id, away }) => [id, away])).toEqual([["7", false], ["3", true]]);
    expect(staying(membersOf(joined([7, 3, 5]) as never), list(3, 5)).map(({ id }) => id)).toEqual(["3", "5"]);
  });
  it("joins only after the player says yes", () => {
    const { asked, questions, say } = start("3");
    say("onGroupInvited", { pid: 7, name: "P7" });
    expect(asked).toEqual([]);
    questions[0]!();
    expect(asked).toEqual([["groupJoin", 7]]);
  });
  it("steps aside when the leader is on another map, so that nobody is stuck", () => {
    const { asked, say } = start("3");
    say("onGroupJoined", joined([7, 3], { 7: 2 }));
    expect(asked).toEqual([["groupAFK"]]);
  });
  it("does not step aside again when the server has done it", () => {
    const { asked, party, say } = start("3");
    say("onGroupJoined", joined([7, 3], { 7: 2 }, { 3: 3 }));
    expect(asked).toEqual([]);
    expect(party.mine?.away).toBe(true);
  });
  it("shows the new leader on his feet after the old one has gone", () => {
    const { party, lines, say } = start("3");
    say("onGroupJoined", joined([7, 3, 5], {}, { 3: 3 }));
    say("onGroupLeave", { sid: 7, name: "P7", mList: list(3, 5) });
    say("onGroupJoined", joined([3, 5]));
    expect([party.leads, party.mine?.away, lines.at(-1)]).toEqual([true, false, ["3", "5"]]);
  });
  it("ends for the one who changes the channel", () => {
    const { party, say } = start("3");
    say("onGroupJoined", joined([7, 3, 5]));
    say("onGroupLeave", { sid: 3, name: "P3", mList: list(7, 5) });
    expect(party.inGroup).toBe(false);
  });
  it("walks in a line without those who stepped aside, and ends with the group", () => {
    const { party, lines, say } = start("7");
    say("onGroupJoined", joined([7, 3, 5]));
    say("setCharactorAfk", { cid: 3, mList: list(7, 3, 5) });
    expect(lines.at(-1)).toEqual(["7", "5"]);
    expect(party.leads).toBe(true);
    say("onGroupDismiss", list(7, 3));
    expect(party.inGroup).toBe(false);
  });
});
describe("people who walk behind each other", () => {
  it("puts everybody in one line only", () => {
    const lines = withLine(withLine([], ["1", "2", "3"]), ["4", "3"]);
    expect(lines).toEqual([["1", "2"], ["4", "3"]]);
    expect(without(lines, ["2"])).toEqual([["4", "3"]]);
    expect([followsIn(lines, "2"), followsIn(lines, "1")]).toEqual([true, false]);
  });
  it("passes over people who are not here, and nobody follows a leader who is not here", () => {
    expect(pairsOf([["1", "2", "3"]], (id) => id !== "2")).toEqual([["3", "1"]]);
    expect(pairsOf([["1", "2", "3"]], (id) => id !== "1")).toEqual([]);
  });
});

describe("the heads of the group and the flag of the leader", () => {
  const all = membersOf(joined([7, 3, 5], {}, { 5: 5 }) as never);
  it("lets the leader hand over, expel and leave", () => {
    expect([choicesOn("7", all, "7"), choicesOn("3", all, "7"), choicesOn("5", all, "7")]).toEqual([["leave"], ["lead", "kick"], ["kick"]]);
  });
  it("lets a member step aside or come back, and leave, but never expel", () => {
    expect([choicesOn("7", all, "3"), choicesOn("5", all, "3"), choicesOn("7", all, "5")]).toEqual([["aside", "leave"], ["aside", "leave"], ["back", "leave"]]);
    expect(choicesOn("7", all, "9")).toEqual([]);
  });
  it("tells who leads after joining, a new leader and the end", () => {
    const { companies, say } = start("3");
    say("onGroupJoined", joined([7, 3, 5], {}, { 5: 5 }));
    say("onGroupJoined", joined([3, 7]));
    say("onGroupDismiss", {});
    expect(companies).toEqual([["7", "3", "5"], ["3", "7"], []]);
  });
  it("knows the leader of another group from what the server sends of people", () => {
    expect([someone({ classId: 1, isLeader: true }, "8").leads, someone({ classId: 1, isLeader: false }, "9").leads]).toEqual([true, undefined]);
  });
  it("swings the flag from its own width to a quarter more and back", () => {
    expect([0, 0.3, 0.6].map((at) => Math.round(swingAt(at) * 100))).toEqual([100, 125, 100]);
  });
});
