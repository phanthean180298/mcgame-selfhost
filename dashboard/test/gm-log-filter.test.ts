import assert from "node:assert/strict"
import { test } from "node:test"

import { containsPattern, parseGmLogFilter } from "../src/lib/gm-log-filter.ts"

const parse = (query: string) => parseGmLogFilter(new URLSearchParams(query))

test("an empty search has no filter", () => {
    assert.deepEqual(parse(""), {
        actor: "",
        action: "",
        targetId: null,
        day: "",
        before: null,
    })
})

test("values are trimmed and numbers read", () => {
    assert.deepEqual(
        parse("actor=%20phan%20&action=ban&target=12&day=2026-12-25&before=90"),
        {
            actor: "phan",
            action: "ban",
            targetId: 12,
            day: "2026-12-25",
            before: 90,
        }
    )
})

test("wrong numbers and overlong words are refused", () => {
    for (const query of [
        "target=abc",
        "target=-1",
        "target=1.5",
        "before=0",
        `actor=${"a".repeat(101)}`,
    ]) {
        assert.equal(parse(query), null, query)
    }
})

test("signs of a LIKE pattern are searched as letters", () => {
    assert.equal(containsPattern("set_currency"), "%set\\_currency%")
    assert.equal(containsPattern("100%"), "%100\\%%")
})
