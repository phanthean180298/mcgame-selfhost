import assert from "node:assert/strict"
import { test } from "node:test"

import { groupByMap, levelText, readCreatureSearch } from "../src/lib/creatures.ts"

const map = (level: number) => ({
    id: 1,
    name: "a",
    low: level,
    high: level,
    boss: false,
})

test("a number searches the id, text searches the name", () => {
    assert.deepEqual(readCreatureSearch(" 1117 "), { id: 1117 })
    assert.deepEqual(readCreatureSearch("Thỏ"), { name: "%Thỏ%" })
    assert.equal(readCreatureSearch("  "), null)
    assert.equal(readCreatureSearch(null), null)
})

test("signs of a pattern are taken as plain text", () => {
    assert.deepEqual(readCreatureSearch("50%_"), { name: "%50\\%\\_%" })
})

test("the level comes from the maps, else from the row", () => {
    assert.equal(levelText({ level: 1, maps: [map(30), map(20)] }), "20 đến 30")
    assert.equal(levelText({ level: 1, maps: [map(30)] }), "30")
    assert.equal(levelText({ level: 9, maps: [] }), "9")
    assert.equal(levelText({ level: 0, maps: [] }), "")
})

test("a map with a row for each level is one entry", () => {
    const stand = { id: 37, name: "Cổ Thành", boss: false }
    assert.deepEqual(
        groupByMap([
            { ...stand, level: 145 },
            { ...stand, level: 141, boss: true },
            { id: 2, name: "b", level: 5, boss: false },
        ]),
        [
            { id: 37, name: "Cổ Thành", low: 141, high: 145, boss: true },
            { id: 2, name: "b", low: 5, high: 5, boss: false },
        ]
    )
})
