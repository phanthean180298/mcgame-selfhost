import assert from "node:assert/strict"
import { test } from "node:test"

import {
    gatheringChanges,
    gatheringProblem,
    type GatheringState,
    parseGathering,
    percentText,
    weightOf,
} from "../src/lib/gathering.ts"

const STATE: GatheringState = {
    weights: [7000, 2000, 700, 250, 45, 5],
    kits: { 2501: { level: 50, seconds: 25, rate: 70, price: 55000 } },
}
const kit = (patch: object): unknown => ({
    ...STATE,
    kits: { 2501: { ...STATE.kits[2501], ...patch } },
})

test("the numbers the server starts with fit", () => {
    assert.equal(gatheringProblem(STATE), null)
    assert.deepEqual(parseGathering(STATE), STATE)
})

test("levels must be six and make 100% together", () => {
    const short = { ...STATE, weights: [6999, 2000, 700, 250, 45, 5] }
    assert.match(gatheringProblem(short) ?? "", /99,99%/)
    assert.equal(parseGathering(short), null)
    assert.equal(parseGathering({ ...STATE, weights: [10000] }), null)
    assert.equal(
        parseGathering({ ...STATE, weights: [10005, 0, 0, 0, 0, -5] }),
        null
    )
})

test("numbers of a kit stay within their limits", () => {
    for (const patch of [
        { rate: 101 },
        { rate: 0 },
        { seconds: 4 },
        { level: 1.5 },
        { price: -1 },
        { price: "5" },
        { level: undefined },
    ]) {
        assert.equal(parseGathering(kit(patch)), null, JSON.stringify(patch))
    }
    assert.equal(parseGathering(null), null)
    assert.equal(parseGathering({ ...STATE, kits: { 2501: null } }), null)
})

test("percent and weight say the same", () => {
    assert.equal(weightOf(0.05), 5)
    assert.equal(weightOf(0.29), 29)
    assert.equal(percentText(45), "0,45%")
})

test("the history names only what changed", () => {
    const after: GatheringState = {
        weights: [6900, 2100, 700, 250, 45, 5],
        kits: { 2501: { level: 50, seconds: 25, rate: 75, price: 55000 } },
    }
    assert.deepEqual(gatheringChanges(STATE, after), [
        "Nguyên liệu cấp 1: 70% thành 69%",
        "Nguyên liệu cấp 2: 20% thành 21%",
        "Sơ Cấp, Thành công (%): 70 thành 75",
    ])
})
