import assert from "node:assert/strict"
import { test } from "node:test"

import {
    lootDiff,
    lootRowText,
    type LootStateRow,
    ratePercent,
} from "../src/lib/loot-changes.ts"

const row = (item_id: number, rate = 500): LootStateRow => ({
    type: 29,
    item_id,
    rate,
    quality: 0,
    qid: 0,
    qty_min: 1,
    qty_max: 1,
    b: 0,
})

test("only rows without an equal partner are shown", () => {
    const { removed, added } = lootDiff(
        [row(1), row(2), row(2)],
        [row(2), row(1), row(3)]
    )
    assert.deepEqual(removed, [row(2)])
    assert.deepEqual(added, [row(3)])
    assert.deepEqual(lootDiff([row(1)], [row(1)]), { removed: [], added: [] })
})

test("a changed rate is one row out and one row in", () => {
    const { removed, added } = lootDiff([row(1, 500)], [row(1, 1000)])
    assert.equal(removed[0].rate, 500)
    assert.equal(added[0].rate, 1000)
})

test("a row reads as the server rolls it, out of 50000", () => {
    assert.equal(ratePercent(500), "1%")
    assert.equal(ratePercent(1), "0,002%")
    assert.equal(
        lootRowText({ ...row(1), b: 1, qty_max: 3, qid: 7 }, "Bình máu"),
        "Bình máu x1 đến 3, 1%, khóa, nhiệm vụ 7"
    )
})
