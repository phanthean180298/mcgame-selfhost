import assert from "node:assert/strict"
import { test } from "node:test"

import {
    checkGood,
    checkMilestone,
    checkOrder,
    fromVietnamInput,
    isOrderAmount,
    orderValue,
    toVietnamInput,
} from "../src/lib/donate.ts"

const order = {
    accountId: "0bd257eb-2d6b-4bb2-9789-4c2583d8b1af",
    amountVnd: 1_000_000,
    channel: "bank",
    transactionCode: " FT123 ",
    note: "",
}

test("1,000,000 VND is 1,000 donate, 10,000 coin and 100,000 gold", () => {
    assert.deepEqual(orderValue(1_000_000), {
        donate: 1_000,
        coin: 10_000,
        gold: 100_000,
    })
})

test("an amount is a whole multiple of 1,000 VND", () => {
    assert.equal(isOrderAmount(1_000), true)
    for (const bad of [0, -1_000, 1_500, 1_000.5, NaN, 100_001_000, "1000"]) {
        assert.equal(isOrderAmount(bad), false, String(bad))
    }
})

test("an order needs an account, a channel and a transaction code", () => {
    const checked = checkOrder(order)
    assert.ok("value" in checked)
    assert.equal(checked.value.transactionCode, "FT123")
    for (const patch of [
        { accountId: "1" },
        { channel: "toString" },
        { transactionCode: " a " },
        { note: "x".repeat(501) },
    ]) {
        assert.ok("problem" in checkOrder({ ...order, ...patch }))
    }
    assert.ok("problem" in checkOrder(null))
})

const milestone = {
    coin_needed: 1000,
    name: "Mốc 1",
    money: 0,
    gold: 0,
    items: [],
    is_enabled: false,
}

test("an empty milestone can be saved but not switched on", () => {
    assert.ok("value" in checkMilestone(milestone))
    assert.ok("problem" in checkMilestone({ ...milestone, is_enabled: true }))
    const items = [{ id: 7, type: 1, count: 2, bound: true }]
    assert.ok("value" in checkMilestone({ ...milestone, items, is_enabled: true }))
    const wrong = [{ id: 7, type: 5, count: 2, bound: true }]
    assert.ok("problem" in checkMilestone({ ...milestone, items: wrong }))
})

test("a good needs a price and an end after its start", () => {
    const good = {
        template_id: 7,
        item_type: 1,
        stack_count: 1,
        is_bound: true,
        price: 30,
        account_limit: 0,
        sort_order: 0,
        starts_at: "2026-12-25T01:00:00Z",
        ends_at: null,
        is_enabled: true,
    }
    assert.ok("value" in checkGood(good))
    for (const patch of [
        { price: 0 },
        { stack_count: 1000 },
        { ends_at: "2026-12-25T00:00:00Z" },
        { ends_at: "soon" },
    ]) {
        assert.ok("problem" in checkGood({ ...good, ...patch }))
    }
})

test("time fields are read and shown in Vietnam time", () => {
    const stored = fromVietnamInput("2026-12-25T08:30")
    assert.equal(stored, "2026-12-25T01:30:00.000Z")
    assert.equal(toVietnamInput(stored), "2026-12-25T08:30")
    assert.equal(fromVietnamInput(""), null)
})
