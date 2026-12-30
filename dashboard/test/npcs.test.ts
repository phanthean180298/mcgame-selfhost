import assert from "node:assert/strict"
import { test } from "node:test"

import type { EventRow } from "../src/lib/events.ts"
import {
    checkNpcPlan,
    describeNpc,
    describeOriginal,
    isShown,
    type NpcRow,
    readNpcIds,
} from "../src/lib/npcs.ts"

const at = (text: string) => Date.parse(`${text}:00+07:00`)
const hall: EventRow = {
    code: "demon_hall",
    name: "Chu Ma Điện",
    days: [0, 1, 2, 3, 4, 5, 6],
    opens: [780],
    length_minutes: 60,
    every_weeks: 1,
    first_day: null,
    from_date: null,
    until_date: null,
    is_built: true,
    live_from: null,
    stopped_at: null,
    min_minutes: 15,
    max_opens: 1,
    keeps_day: true,
    note: "",
}
const base: NpcRow = {
    npc_id: 1776,
    name: "Sứ Giả Ma Điện",
    map_id: 61,
    map_name: "Tử Tức Đảo",
    x: 1,
    y: 2,
    original: "",
    note: "",
    mode: "event",
    event_code: "demon_hall",
    lead_minutes: 30,
    stay_minutes: 0,
    open_minute: 0,
    length_minutes: 0,
    from_date: null,
    until_date: null,
    is_random: false,
    slots: [],
    spots: [],
    map_width: 3000,
    map_height: 2000,
    map_spots: "",
}
const shown = (row: Partial<NpcRow>, time: string, event = hall) =>
    isShown({ ...base, ...row }, [event], at(time))

test("a person of an event stands there from the lead time to its end", () => {
    assert.equal(shown({}, "2026-12-30T12:29"), false)
    assert.equal(shown({}, "2026-12-30T12:30"), true)
    assert.equal(shown({}, "2026-12-30T13:59"), true)
    assert.equal(shown({}, "2026-12-30T14:00"), false)
    assert.equal(shown({ stay_minutes: 1439 }, "2026-12-30T23:59"), true)
    assert.equal(shown({ stay_minutes: 1439 }, "2026-12-31T00:01"), false)
    const stopped = { ...hall, stopped_at: "2026-12-01T00:00:00Z" }
    assert.equal(shown({}, "2026-12-30T13:10", stopped), false)
})

test("hours go past midnight", () => {
    const night = {
        mode: "hours",
        open_minute: 1380,
        length_minutes: 120,
    } as const
    assert.equal(shown(night, "2026-12-30T22:59"), false)
    assert.equal(shown(night, "2026-12-30T23:00"), true)
    assert.equal(shown(night, "2026-12-31T00:59"), true)
    assert.equal(shown(night, "2026-12-31T01:00"), false)
})

test("dates count both days, off and always need no clock", () => {
    const tet = {
        mode: "dates",
        from_date: "2027-02-05",
        until_date: "2027-02-07",
    } as const
    assert.equal(shown(tet, "2027-02-04T23:59"), false)
    assert.equal(shown(tet, "2027-02-05T00:00"), true)
    assert.equal(shown(tet, "2027-02-07T23:59"), true)
    assert.equal(shown(tet, "2027-02-08T00:00"), false)
    assert.equal(shown({ mode: "off" }, "2026-12-30T13:10"), false)
    assert.equal(shown({ mode: "always" }, "2026-12-30T03:10"), true)
})

test("the original field is read as the game server reads it", () => {
    const christmas = "new|2025/12/25/0/0/0-2025/12/28/23/59/0"
    assert.equal(describeOriginal(christmas), "25/12/2025 đến 28/12/2025")
    assert.equal(
        shown({ mode: "data", original: christmas }, "2025-12-26T10:00"),
        true
    )
    assert.equal(
        shown({ mode: "data", original: christmas }, "2026-12-26T10:00"),
        false
    )
    const sunday = "20-23|0-0|1-31|0-11"
    assert.equal(describeOriginal(sunday), "20 đến 23 giờ, chủ nhật")
    assert.equal(
        shown({ mode: "data", original: sunday }, "2026-12-27T21:00"),
        true
    )
    assert.equal(
        shown({ mode: "data", original: sunday }, "2026-12-28T21:00"),
        false
    )
    assert.equal(describeOriginal(""), "Luôn hiện")
})

test("the table says the plan in words", () => {
    assert.equal(describeNpc(base, [hall]), "Chu Ma Điện, hiện trước 30 phút")
    assert.equal(
        describeNpc(
            { ...base, mode: "hours", open_minute: 1320, length_minutes: 120 },
            []
        ),
        "22:00 đến 00:00 mỗi ngày"
    )
})

test("a plan keeps only what its mode uses", () => {
    assert.deepEqual(checkNpcPlan({ ...base, mode: "off" }), {
        value: {
            mode: "off",
            event_code: null,
            lead_minutes: 0,
            stay_minutes: 0,
            open_minute: 0,
            length_minutes: 0,
            from_date: null,
            until_date: null,
            is_random: false,
            slots: [],
        },
    })
    for (const wrong of [
        { mode: "toString" },
        { ...base, event_code: null },
        { ...base, lead_minutes: 1440 },
        { ...base, mode: "hours", length_minutes: 0 },
        { ...base, mode: "hours", open_minute: -1, length_minutes: 5 },
        {
            ...base,
            mode: "dates",
            from_date: "2027-02-07",
            until_date: "2027-02-05",
        },
    ]) {
        assert.ok("problem" in checkNpcPlan(wrong))
    }
})

test("ids are whole numbers, at most a hundred", () => {
    assert.deepEqual(readNpcIds([41, 41, 42]), [41, 42])
    for (const wrong of [[], "41", [1.5], [0], Array(101).fill(1)]) {
        assert.equal(readNpcIds(wrong), null)
    }
})
