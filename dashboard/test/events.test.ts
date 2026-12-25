import assert from "node:assert/strict"
import { test } from "node:test"

import {
    allSessions,
    checkBoost,
    checkPlan,
    dayNumber,
    describePlan,
    type EventRow,
    overlapsOf,
    parseClocks,
    sessionsOf,
} from "../src/lib/events.ts"

const at = (text: string) => Date.parse(`${text}:00+07:00`)
const base: EventRow = {
    code: "tula",
    name: "Tula",
    days: [6],
    opens: [930],
    length_minutes: 150,
    every_weeks: 1,
    first_day: null,
    from_date: null,
    until_date: null,
    is_built: true,
    live_from: null,
    stopped_at: null,
    min_minutes: 45,
    max_opens: 1,
    keeps_day: true,
    note: "",
}
const friday = dayNumber(at("2026-12-25T00:10"))

test("a weekly event opens on its day in Vietnam time", () => {
    const [session, ...rest] = sessionsOf(base, friday, 7)
    assert.equal(rest.length, 0)
    assert.equal(session.start, at("2026-12-26T15:30"))
    assert.equal(session.end, at("2026-12-26T18:00"))
})

test("two events every second week alternate as in the game server", () => {
    const mirage = { ...base, days: [0], every_weeks: 2, first_day: "2026-12-20" }
    const plaza = { ...mirage, first_day: "2026-12-27" }
    const starts = (row: EventRow) =>
        sessionsOf(row, friday, 28).map(one =>
            new Date(one.start).toISOString().slice(0, 10)
        )
    assert.deepEqual(starts(mirage), ["2027-01-03", "2027-01-17"])
    assert.deepEqual(starts(plaza), ["2026-12-27", "2027-01-10"])
})

test("stopped, unbuilt and out of date events do not open", () => {
    for (const patch of [
        { stopped_at: "2026-12-25T00:00:00Z" },
        { is_built: false },
        { until_date: "2026-12-25" },
        { from_date: "2027-01-10" },
        { live_from: "2026-12-26T09:00:00Z" },
    ]) {
        assert.equal(sessionsOf({ ...base, ...patch }, friday, 7).length, 0)
    }
})

test("overlaps are named, events that only touch are not", () => {
    const other = { ...base, code: "a", name: "A", opens: [1000] }
    const after = { ...base, code: "b", name: "B", opens: [1080] }
    assert.deepEqual(overlapsOf(base, [base, other, after], friday), ["A"])
    assert.equal(allSessions([after, base], friday, 7)[0].code, "tula")
})

test("hours are read and written", () => {
    assert.deepEqual(parseClocks("12:25, 19:55"), [745, 1195])
    for (const bad of ["25:00", "12:60", "noon"]) {
        assert.equal(parseClocks(bad), null)
    }
    assert.equal(describePlan(base), "T7, 15:30-18:00")
})

test("a plan with wrong hours is refused", () => {
    assert.ok("value" in checkPlan(base, base))
    for (const patch of [
        { days: [] },
        { days: [7] },
        { opens: [600, 900] },
        { opens: [1400] },
        { length_minutes: 30 },
        { every_weeks: 2 },
        { from_date: "2027-01-02", until_date: "2027-01-01" },
        { until_date: "soon" },
    ]) {
        assert.ok("problem" in checkPlan({ ...base, ...patch }, base))
    }
    const quiz = { min_minutes: 15, max_opens: 8 }
    const close = { ...base, opens: [700, 705], length_minutes: 15 }
    assert.ok("problem" in checkPlan(close, quiz))
})

test("a boost needs a rate above 1 and an end in the future", () => {
    const now = at("2026-12-25T12:00")
    const boost = {
        exp_rate: 2,
        drop_rate: 1,
        gold_rate: 1,
        starts_at: "2026-12-25T06:00:00Z",
        ends_at: "2026-12-25T08:00:00Z",
        note: " x ",
    }
    const checked = checkBoost(boost, now)
    assert.ok("value" in checked && checked.value.note === "x")
    for (const patch of [
        { exp_rate: 1 },
        { exp_rate: 11 },
        { gold_rate: 0 },
        { ends_at: "2026-12-25T04:00:00Z", starts_at: "2026-12-25T03:00:00Z" },
        { ends_at: null },
        { ends_at: "2027-03-01T00:00:00Z" },
    ]) {
        assert.ok("problem" in checkBoost({ ...boost, ...patch }, now))
    }
})
