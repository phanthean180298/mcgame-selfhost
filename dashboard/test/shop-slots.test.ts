import assert from "node:assert/strict"
import { test } from "node:test"

import {
    discounted,
    parseSlot,
    type Price,
    priceOf,
    priceProblem,
    priceText,
    priceWarnings,
    type ShopGood,
    shopName,
    slotChanges,
    type SlotState,
    VIP_SHOP,
    withPrice,
} from "../src/lib/shop-slots.ts"

const FREE: SlotState = {
    money: 0,
    gold: 0,
    point: 0,
    p_type1: 0,
    p_num1: 0,
    p_type2: 0,
    p_num2: 0,
    gt: 0,
    st: 0,
    closed: false,
}
const good = (patch: Partial<ShopGood> = {}): ShopGood => ({
    id: 1,
    type: 29,
    item_id: 5,
    name: "Bình máu",
    quality: 0,
    own_silver: 400,
    own_gold: 0,
    resell: 100,
    version: 0,
    state: FREE,
    ...patch,
})
const price = (patch: Partial<Price>): Price => ({
    ...priceOf(FREE),
    ...patch,
})
const nameOf = (id: number) => `điểm ${id}`

test("a price is read in the order the server charges it: points, gold, silver, own price", () => {
    const all = { ...FREE, p_type1: 20, p_num1: 9, gold: 5, money: 3 }
    assert.equal(priceOf(all).kind, "points")
    assert.equal(priceOf({ ...all, p_type1: 0 }).kind, "gold")
    assert.equal(priceOf({ ...FREE, money: 3 }).kind, "silver")
    assert.equal(priceOf({ ...FREE, point: 3 }).kind, "own")
})

test("a new price leaves nothing of the old one", () => {
    const old = { ...FREE, p_type1: 20, p_num1: 9, p_type2: 3, p_num2: 1 }
    const next = withPrice(
        { ...old, money: 4, point: 7, st: 2 },
        price({ kind: "gold", amount: 12, secondCurrency: 3, secondAmount: 1 })
    )
    assert.deepEqual(next, { ...FREE, gold: 12, st: 2 })
    assert.deepEqual(withPrice(old, priceOf(old)), old)
})

test("prices the server would give away or refuse are not saved", () => {
    assert.ok(priceProblem(good(), 65, price({ kind: "gold", amount: 0 })))
    assert.ok(priceProblem(good(), 65, price({ kind: "gold", amount: 1.5 })))
    assert.ok(priceProblem(good(), 65, price({ kind: "points", amount: 5 })))
    assert.ok(
        priceProblem(good(), VIP_SHOP, price({ kind: "silver", amount: 5 }))
    )
    assert.ok(priceProblem(good({ type: 19 }), 65, price({ kind: "own" })))
    assert.equal(priceProblem(good(), 65, price({ kind: "own" })), null)
    assert.equal(
        priceProblem(
            good(),
            65,
            price({
                kind: "points",
                currency: 60,
                secondCurrency: 3,
                secondAmount: 5,
            })
        ),
        null
    )
})

test("a silver price below what a shop pays back is warned about", () => {
    assert.equal(priceWarnings(good(), { ...FREE, money: 99 }).length, 1)
    assert.equal(priceWarnings(good(), { ...FREE, money: 100 }).length, 0)
    assert.equal(priceWarnings(good(), { ...FREE, gold: 1 }).length, 0)
    assert.equal(priceWarnings(good(), FREE).length, 0)
})

test("a price as text", () => {
    assert.equal(priceText(good(), FREE, nameOf), "400 bạc (giá gốc)")
    assert.equal(
        priceText(
            good(),
            { ...FREE, p_type1: 60, p_num1: 2, p_type2: 3, p_num2: 1500 },
            nameOf
        ),
        "2 điểm 60 + 1.500 điểm 3"
    )
    assert.match(priceText(good({ own_silver: 0 }), FREE, nameOf), /Chưa có/)
})

test("a discount never makes a thing free", () => {
    assert.equal(discounted(200, 25), 150)
    assert.equal(discounted(1, 90), 1)
    assert.equal(discounted(100, 100), 1)
    assert.equal(discounted(0, 10), 0)
})

test("changes are told in words", () => {
    const text = (state: SlotState) => priceText(good(), state, nameOf)
    assert.deepEqual(
        slotChanges(FREE, { ...FREE, gold: 5, st: 5, closed: true }, text),
        [
            "Giá: 400 bạc (giá gốc) đổi thành 5 vàng",
            "Nhãn: Không nhãn đổi thành Ẩn khỏi danh sách",
            "Ngừng bán",
        ]
    )
})

test("a request must carry a whole slot", () => {
    assert.deepEqual(parseSlot({ ...FREE, sid: 4 }), FREE)
    assert.equal(parseSlot({ ...FREE, gold: "5" }), null)
    assert.equal(parseSlot({ ...FREE, closed: 1 }), null)
    assert.equal(parseSlot(null), null)
})

test("shops are named by their tab, their people, or a short text", () => {
    assert.equal(shopName({ id: 65, npcs: ["A"] }), "Quý")
    assert.equal(shopName({ id: 4, npcs: ["A", "B"] }), "A, B")
    assert.equal(shopName({ id: 102, npcs: [] }), "Mê trận")
    assert.equal(
        shopName({ id: 136, npcs: [] }),
        "Hoang Thú Tranh Hùng (đấu pet thường)"
    )
    assert.equal(shopName({ id: 999, npcs: [] }), "Shop 999")
})
