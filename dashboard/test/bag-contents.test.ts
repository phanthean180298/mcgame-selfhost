import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import {
    type BagRow,
    changedFields,
    checkRows,
    drawKind,
    drawShares,
    formatShare,
    plainText,
    tryBag,
    withDrawKind,
} from "../src/lib/bag-contents.ts"

const row = (rate: number, payload: Record<string, unknown> = {}): BagRow => ({
    type: 29,
    award_id: rate + 1,
    count: 1,
    rate,
    quality: 0,
    pre_name_type: 0,
    payload,
})
const near = (got: number[], want: number[], within = 1e-9) =>
    got.forEach((value, at) =>
        assert.ok(Math.abs(value - want[at]) <= within, `${got} is not ${want}`)
    )

test("a share follows the draw of the server, not weight / sum", () => {
    near(drawShares([row(100), row(50)]), [0.75, 0.25])
    near(drawShares([row(3), row(2), row(1)]), [11 / 18, 5 / 18, 2 / 18])
    near(drawShares([row(7), row(7)]), [0.5, 0.5])
    near(drawShares([row(5), row(0), row(9, { guaranteed: true })]), [1, 0, 1])
    near(drawShares([row(5, { choice: true })]), [0])
    assert.deepEqual(drawShares([]), [])
})

test("ten thousand openings agree with the shares", () => {
    let seed = 7
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    const rows = [row(100), row(40), row(5), row(1, { guaranteed: true })]
    const hits = tryBag(rows, 10_000, random)
    near(
        hits.map(hit => hit / 10_000),
        drawShares(rows),
        0.02
    )
    assert.equal(hits[3], 10_000)
    assert.deepEqual(tryBag([row(0)], 10, random), [0])
})

test("the way a row comes out keeps the rest of its payload", () => {
    const sure = withDrawKind(row(1, { color: 4, choice: true }), "sure")
    assert.deepEqual(sure.payload, { color: 4, guaranteed: true })
    assert.equal(drawKind(sure), "sure")
    assert.deepEqual(withDrawKind(sure, "draw").payload, { color: 4 })
})

test("rows are checked before they are sent to the database", () => {
    assert.equal(checkRows([{ ...row(1), quality: 1.63 }])?.[0].quality, 1.63)
    for (const bad of [
        { count: 0 },
        { count: 1.5 },
        { rate: -1 },
        { quality: Number.NaN },
        { payload: [] },
        { award_id: "5" },
    ]) {
        assert.equal(checkRows([{ ...row(1), ...bad }]), null)
    }
    assert.equal(checkRows(Array(101).fill(row(1))), null)
    assert.equal(checkRows("x"), null)
})

test("small helpers", () => {
    assert.deepEqual(changedFields({ a: 1, b: 2 }, { a: 1, b: 3 }), { b: 3 })
    assert.equal(plainText("Túi Đổi"), "tui doi")
    assert.equal(formatShare(0.125), "12,5%")
})

test("the bags of pet skill books show the shares the owner asked for", () => {
    const seed = readFileSync(
        new URL(
            "../../supabase/seeds/data_bag_contents.sql",
            import.meta.url
        ),
        "utf8"
    )
    const booksOf = (bag: number): BagRow[] =>
        [
            ...seed.matchAll(
                new RegExp(`\\(\\d+, ${bag}, (\\d+), 29, 1, (\\d+),.*'(.*)'\\)`, "g")
            ),
        ].map(([, award, rate, payload]) => ({
            ...row(Number(rate), JSON.parse(payload)),
            award_id: Number(award),
        }))
    near(drawShares(booksOf(1000031)), Array(5).fill(1 / 5))
    near(drawShares(booksOf(1000032)), Array(11).fill(1 / 11))
    near(drawShares(booksOf(1000033)), [
        ...Array(11).fill(0.7 / 11),
        ...Array(11).fill(0.3 / 11),
    ])
    assert.deepEqual(
        [1000031, 1000032, 1000033].map(bag => booksOf(bag).length),
        [5, 11, 22]
    )
})
