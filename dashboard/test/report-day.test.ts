import assert from "node:assert/strict"
import { test } from "node:test"

import { dayRange, vietnamDay } from "../src/lib/report-day.ts"

test("a day starts at midnight in Vietnam", () => {
    assert.deepEqual(dayRange("2026-12-23"), {
        from: "2026-12-22T17:00:00.000Z",
        to: "2026-12-23T17:00:00.000Z",
    })
    assert.equal(vietnamDay(new Date("2026-12-22T17:00:00Z")), "2026-12-23")
})

test("a malformed or impossible day is refused", () => {
    for (const day of ["", "2026-02-30", "2026-13-01", "23/12/2026"]) {
        assert.equal(dayRange(day), null, day)
    }
})
