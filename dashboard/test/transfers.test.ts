import assert from "node:assert/strict"
import { test } from "node:test"

import {
    amountText,
    funnelSigns,
    type Funnel,
    isAccountId,
    pickNumber,
    TRANSFER_DAYS,
} from "../src/lib/transfers.ts"

const FUNNEL: Funnel = {
    account_id: "a",
    username: "u",
    is_banned: false,
    characters: [],
    givers: 3,
    one_way: 0,
    same_address: 0,
    transfers: 3,
    items: 2,
    pets: 0,
    money: 0,
    gold: 0,
    money_back: 0,
    gold_back: 0,
    last_at: "",
    giver_list: [],
    total: 1,
}

test("an account is marked only for a shared address or for gifts without return", () => {
    assert.deepEqual(funnelSigns(FUNNEL), [])
    assert.equal(funnelSigns({ ...FUNNEL, one_way: 2, same_address: 1 }).length, 2)
})

test("amounts are written with names, or counted when there are none", () => {
    const none = { money: 0, gold: 0, pets: 0 }
    assert.equal(amountText({ ...none, items: null }), "không có gì")
    assert.equal(amountText({ ...none, items: 2, gold: 5 }), "2 món, 5 vàng")
    const item = { id: 7, type: 1, name: null, count: 3 }
    assert.equal(amountText({ ...none, items: [item] }), "mã 7 x3")
})

test("filters outside the offered ones fall back or are refused", () => {
    assert.equal(pickNumber("30", TRANSFER_DAYS, 7), 30)
    assert.equal(pickNumber("9999", TRANSFER_DAYS, 7), 7)
    assert.equal(isAccountId("c2f7d1b8-6a94-4d0e-8b25-90e47c3a1205"), true)
    assert.equal(isAccountId("1 or 1=1"), false)
})
