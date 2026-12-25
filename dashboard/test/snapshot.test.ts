import assert from "node:assert/strict"
import { test } from "node:test"

import {
    canRestoreAlone,
    describeItem,
    formatBytes,
    itemKey,
    isBackupLate,
    moneyAfter,
    parseId,
    templateKey,
} from "../src/lib/snapshot.ts"

const item = (then: number, now: number, held_back = 0) => ({
    id: 1,
    template_id: 2,
    item_type: 2,
    then,
    now,
    held_back,
})

test("each item says what a full restore does", () => {
    assert.equal(describeItem(item(0, 3)), "Sẽ mất, có sau bản lưu")
    assert.equal(describeItem(item(5, 0)), "Trả lại 5")
    assert.equal(describeItem(item(5, 2)), "Đổi từ 2 về 5")
    assert.equal(
        describeItem(item(5, 0, 5)),
        "Không trả lại, đã đưa cho người khác"
    )
    assert.equal(
        describeItem(item(10, 0, 4)),
        "Trả lại 6, giữ lại 4 đã đưa cho người khác"
    )
    assert.equal(
        describeItem(item(10, 6, 4)),
        "Giữ nguyên, giữ lại 4 đã đưa cho người khác"
    )
})

test("one item comes back only when it is gone and was not given away", () => {
    assert.equal(canRestoreAlone(item(5, 0)), true)
    for (const other of [item(5, 1), item(0, 5), item(5, 0, 1)]) {
        assert.equal(canRestoreAlone(other), false)
    }
})

test("money given away is held back and never goes below zero", () => {
    const money = { currency: "gold", then: 100, now: 0, heldBack: 30 }
    assert.equal(moneyAfter(money), 70)
    assert.equal(moneyAfter({ ...money, heldBack: 130 }), 0)
})

test("the backup is late after five minutes, or when it never ran", () => {
    const now = "2026-12-25T10:00:00Z"
    assert.equal(isBackupLate("2026-12-25T09:56:00Z", now), false)
    assert.equal(isBackupLate("2026-12-25T09:54:00Z", now), true)
    assert.equal(isBackupLate(null, now), true)
})

test("a sword and a potion with the same id keep their own names", () => {
    assert.equal(itemKey(2, 7), templateKey(true, 7))
    for (const type of [1, 3, 4]) {
        assert.equal(itemKey(type, 7), templateKey(false, 7))
    }
    assert.notEqual(itemKey(1, 7), itemKey(2, 7))
})

test("ids and sizes", () => {
    assert.equal(parseId("12"), 12)
    for (const bad of ["0", "-1", "1.5", "a", "", "1e3"]) {
        assert.equal(parseId(bad), null, bad)
    }
    assert.equal(formatBytes(152_202_240), "145.2 MB")
    assert.equal(formatBytes(2 * 1024 ** 3), "2.0 GB")
})
