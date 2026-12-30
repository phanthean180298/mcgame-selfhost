import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import {
    describeWeek,
    draftsOf,
    isInWeek,
    MERCHANTS,
    parseSpot,
    readSlots,
    readSpots,
    slotsOf,
    spotsOfMap,
    toggleSpot,
} from "../src/lib/npc-week.ts"
import { checkNpcPlan } from "../src/lib/npcs.ts"

const evenings = [
    { days: [1, 3], open: 1140, length: 240 },
    { days: [6], open: 1380, length: 120 },
]

test("a slot belongs to the day it opens on", () => {
    assert.equal(isInWeek(evenings, 1, 1139), false)
    assert.equal(isInWeek(evenings, 1, 1140), true)
    assert.equal(isInWeek(evenings, 1, 1380), false)
    assert.equal(isInWeek(evenings, 2, 1200), false)
    assert.equal(isInWeek(evenings, 0, 59), true)
    assert.equal(isInWeek(evenings, 0, 60), false)
    assert.equal(isInWeek(evenings, 6, 30), false)
})

test("the form starts with every evening from 19 to 23 and keeps saved slots", () => {
    assert.deepEqual(slotsOf(draftsOf([])), [
        { days: [0, 1, 2, 3, 4, 5, 6], open: 1140, length: 240 },
    ])
    assert.deepEqual(slotsOf(draftsOf(evenings)), evenings)
    const whole = slotsOf([{ days: [1], from: "08:00", until: "08:00" }])
    assert.equal(whole[0].length, 1440)
    assert.equal(
        describeWeek(evenings),
        "T2, T4 19:00 đến 23:00; T7 23:00 đến 01:00"
    )
})

test("wrong slots and places are refused", () => {
    const wrong = [
        [],
        [{ days: [], open: 1, length: 1 }],
        [{ days: [7], open: 1, length: 1 }],
        [{ days: [1], open: -1, length: 0 }],
        [null],
        "x",
    ]
    for (const slots of wrong) {
        assert.equal(readSlots(slots), null)
        assert.ok("problem" in checkNpcPlan({ mode: "week", slots }))
    }
    assert.ok(
        "problem" in
            checkNpcPlan({
                mode: "week",
                slots: slotsOf([{ days: [1], from: "19h", until: "23:00" }]),
            })
    )
    assert.ok("value" in checkNpcPlan({ mode: "week", slots: evenings }))
    assert.deepEqual(readSpots([]), [])
    for (const spots of [
        [[1]],
        [[1.5, 2]],
        [[-1, 2]],
        "x",
        Array(61).fill([1, 2]),
    ]) {
        assert.equal(readSpots(spots), null)
    }
})

test("places are read, chosen and taken away", () => {
    assert.deepEqual(spotsOfMap("2610,260|2730,700|"), [
        [2610, 260],
        [2730, 700],
    ])
    assert.deepEqual(parseSpot(" 610, 1210 "), [610, 1210])
    assert.equal(parseSpot("610"), null)
    assert.deepEqual(toggleSpot([[1, 2]], [3, 4]), [
        [1, 2],
        [3, 4],
    ])
    assert.deepEqual(
        toggleSpot(
            [
                [1, 2],
                [3, 4],
            ],
            [1, 2]
        ),
        [[3, 4]]
    )
})

test("the merchants of the page are those of the game server", () => {
    const source = readFileSync("../internal/domain/npcplan/plan.go", "utf8")
    assert.match(source, /ids := \[\]int\{85, 86, 87\}/)
    assert.match(source, /for id := 62; id <= 81; id\+\+/)
    assert.equal(MERCHANTS.length, 23)
})
