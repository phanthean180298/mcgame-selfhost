import assert from "node:assert/strict"
import { test } from "node:test"

import { canRecall, giftText, sendState } from "../src/lib/gift-sends.ts"
import { drawKind } from "../src/lib/bag-contents.ts"
import {
    bagRowsOf,
    canSend,
    GIFT_SET_GROUPS,
    giftsOf,
} from "../src/lib/gift-sets.ts"
import { GIFT_SETS } from "../src/lib/gift-sets-data.ts"
import {
    parsePlanRows,
    planChanges,
    planProblem,
    planShare,
} from "../src/lib/plan-rows.ts"
import {
    numbersText,
    parseRows,
    type RewardDefinition,
    rowChanges,
    rowShare,
    rowsProblem,
} from "../src/lib/reward-tables.ts"

const TABLE: RewardDefinition = {
    key: "t",
    group: "g",
    title: "T",
    note: "",
    shown: false,
    labels: ["Hạng 1", "Hạng 2"],
    fields: [
        { key: "item", label: "Túi", kind: "item", low: 0, high: 9999, whole: true },
        { key: "count", label: "Số", kind: "number", low: 1, high: 99, whole: true },
    ],
}
const ROWS = [
    { item: 5, count: 1 },
    { item: 6, count: 2 },
]
const PLAN = { id: 1, table: 29, item: 5, count: 1, rate: 3, quality: 0, bound: 1 }

test("every online set has a source, a known group and a title of its own", () => {
    assert.equal(GIFT_SETS.length, 60)
    assert.equal(new Set(GIFT_SETS.map(set => set.key)).size, 60)
    for (const set of GIFT_SETS) {
        assert.ok(URL.canParse(set.source), set.key)
        assert.ok(GIFT_SET_GROUPS[set.group], set.key)
        assert.doesNotMatch(JSON.stringify(set), /[\u4e00-\u9fff]/, set.key)
        for (const { rate } of set.rewards) {
            assert.ok(rate === undefined || typeof rate === "number", set.key)
        }
    }
})

test("a set hands over only things the game has and a mail can carry", () => {
    const base = { name: "A", count: 1, id: 7 }
    assert.equal(canSend({ ...base, type: "item" }), true)
    assert.equal(canSend({ ...base, type: "item", id: null }), false)
    assert.equal(canSend({ ...base, type: "title" }), false)
    assert.equal(canSend({ ...base, type: "item", rate: 5 }), false)
    for (const set of GIFT_SETS) {
        assert.ok(giftsOf(set).every(gift => gift.id > 0 && gift.count > 0))
    }
})

test("a reward table refuses missing rows, empty cells and numbers out of range", () => {
    assert.equal(rowsProblem(TABLE, ROWS), null)
    assert.ok(rowsProblem(TABLE, ROWS.slice(1)))
    for (const count of [0, 100, 1.5, Number.NaN]) {
        assert.ok(rowsProblem(TABLE, [ROWS[0], { item: 6, count }]), `${count}`)
    }
    assert.equal(parseRows([{ item: "5" }]), null)
    assert.equal(parseRows("x"), null)
})

test("the history of a table names the cell that changed", () => {
    const lines = rowChanges(
        TABLE,
        ROWS,
        [ROWS[0], { item: 6, count: 9 }],
        (_, value) => String(value)
    )
    assert.deepEqual(lines, ["Hạng 2, Số: 2 thành 9"])
})

test("a table with shares shows the real chance of each row", () => {
    const table: RewardDefinition = {
        ...TABLE,
        labels: null,
        fields: [
            { key: "pet", label: "Pet", kind: "pet", low: 1, high: 9999, whole: true },
            { key: "share", label: "Trọng số", kind: "number", low: 0, high: 99, whole: false },
        ],
    }
    const rows = [
        { pet: 1, share: 2 },
        { pet: 2, share: 2 },
        { pet: 3, share: 1 },
    ]
    assert.equal(rowShare(table, rows, 0), 40)
    assert.equal(rowShare(table, rows, 2), 20)
    assert.equal(rowShare(table, [{ pet: 1, share: 0 }], 0), 0)
    assert.equal(rowShare(TABLE, ROWS, 0), null)
})

test("a prize pool shows real shares and refuses a pool that gives nothing", () => {
    const rows = [PLAN, { ...PLAN, id: null, item: 6, rate: 1 }]
    assert.equal(planShare(rows, 0), 75)
    assert.equal(planProblem(rows), null)
    assert.ok(planProblem([{ ...PLAN, rate: 0 }]))
    assert.ok(planProblem([{ ...PLAN, count: Number.NaN }]))
    assert.deepEqual(parsePlanRows(rows), rows)
    assert.equal(parsePlanRows([{ ...PLAN, rate: "3" }]), null)
    assert.equal(planChanges(rows, [PLAN], () => "Loa").length, 1)
})

test("the log says what was sent and when it can still be taken back", () => {
    const send = {
        batch: "b",
        subject: "s",
        created_by: "a",
        created_at: "",
        is_everyone: false,
        recipients: [1],
        gifts: [],
        sent: 1,
        claimed: 1,
        waiting: 0,
        is_finished: true,
        recalled_at: null,
        recalled_by: null,
        total: 1,
    }
    assert.equal(canRecall(send), false)
    assert.equal(canRecall({ ...send, is_finished: false }), true)
    assert.equal(canRecall({ ...send, waiting: 1 }), true)
    assert.equal(sendState(send), "Gửi xong")
    assert.equal(giftText([]), "Chỉ có chữ")
})

test("a set that describes a bag fills it with things that always come out", () => {
    const bags = GIFT_SETS.filter(set => set.bag)
    assert.equal(bags.length, 13)
    for (const set of bags) {
        const rows = bagRowsOf(set)
        assert.ok(rows.length > 0, set.key)
        assert.ok(rows.every(({ row }) => row.award_id !== set.bag), set.key)
        assert.ok(rows.every(({ row }) => drawKind(row) === "sure"), set.key)
    }
})

test("chances that share one draw must add up to the total", () => {
    const field = { kind: "number", low: 0, high: 100, whole: true } as const
    const table: RewardDefinition = {
        ...TABLE,
        labels: ["Cấp 5"],
        fields: [
            { ...field, key: "purple", label: "Tím" },
            { ...field, key: "orange", label: "Cam" },
        ],
        total: 100,
    }
    assert.equal(rowsProblem(table, [{ purple: 95, orange: 5 }]), null)
    assert.match(rowsProblem(table, [{ purple: 95, orange: 6 }]) ?? "", /100/)
    assert.match(rowsProblem(table, [{ purple: 0, orange: 0 }]) ?? "", /100/)
    assert.equal(numbersText(table, [{ purple: 95, orange: 5 }]), "95 / 5")
})
