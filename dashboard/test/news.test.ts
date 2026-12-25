import assert from "node:assert/strict"
import { test } from "node:test"

import {
    type Announcement,
    describeState,
    parseAnnouncement,
    textProblem,
} from "../src/lib/announcements.ts"
import {
    parseReward,
    type Tier,
    tierForDatabase,
    tiersProblem,
} from "../src/lib/rankings.ts"
import {
    postProblem,
    postRow,
    renderBody,
    type SitePostForm,
    slugOf,
} from "../src/lib/site-posts.ts"

const NOW = new Date("2027-01-01T00:00:00Z")

test("announcement texts are plain, one line and at most 200 characters", () => {
    for (const good of ["Bảo trì lúc 5 giờ", "ă".repeat(200), "[Sự kiện] x2"]) {
        assert.equal(textProblem(good), null, good)
    }
    for (const bad of ["", "  ", "<b>x</b>", "a & b", "a\nb", "[@ITEM|1|", "a".repeat(201)]) {
        assert.ok(textProblem(bad), JSON.stringify(bad))
    }
})

test("an announcement needs a known kind and real times", () => {
    const good = { kind: "chat", body: " x ", send_at: null, every_minutes: null, until: null }
    assert.equal(parseAnnouncement(good)?.body, "x")
    for (const broken of [{ kind: "mail" }, { body: 1 }, { send_at: "soon" }, { send_at: undefined }, { every_minutes: 1.5 }]) {
        assert.equal(parseAnnouncement({ ...good, ...broken }), null, JSON.stringify(broken))
    }
})

test("an announcement counts as sent only after the server said so", () => {
    const row = { kind: "chat", status: "waiting", send_at: "2026-12-31T00:00:00Z", sends: 0, unsure: 0 } as Announcement
    assert.equal(describeState(row, NOW), "Chờ gửi")
    assert.equal(describeState({ ...row, status: "done", sends: 1 }, NOW), "Đã gửi")
    assert.match(describeState({ ...row, status: "done", unsure: 1 }, NOW), /không chắc/)
    assert.match(describeState({ ...row, status: "missed" }, NOW), /Không gửi/)
    assert.equal(describeState({ ...row, kind: "login" }, NOW), "Đang hiện")
})

const TIER: Tier = { first: 1, last: 1, money: 5, gold: 0, item_id: 0, item_type: 1, count: 1, bound: true }

test("reward places do not overlap and every one has a gift", () => {
    assert.equal(tiersProblem([{ ...TIER, first: 2, last: 50 }, TIER]), null)
    for (const bad of [
        [],
        [TIER, TIER],
        [{ ...TIER, last: 51 }],
        [{ ...TIER, first: 3, last: 2 }],
        [{ ...TIER, money: 0 }],
        [{ ...TIER, money: -5 }],
        [{ ...TIER, gold: 0.5 }],
        [{ ...TIER, item_id: 7, count: 0 }],
        [{ ...TIER, item_id: 7, item_type: 3 }],
        [{ first: 1, last: 1 } as Tier],
        Array.from({ length: 11 }, (_, at) => ({ ...TIER, first: at + 1, last: at + 1 })),
    ]) {
        assert.ok(tiersProblem(bad), JSON.stringify(bad))
    }
})

test("a tier without an item names none", () => {
    assert.deepEqual(tierForDatabase(TIER), { first: 1, last: 1, money: 5, gold: 0 })
    assert.equal(tierForDatabase({ ...TIER, item_id: 9 }).item_id, 9)
})

test("a reward mail needs plain texts and a list", () => {
    const good = { subject: "Top", body: "Chúc mừng", tiers: [TIER] }
    assert.ok(parseReward(good))
    for (const broken of [{ subject: "" }, { body: "<b>" }, { tiers: "x" }, { tiers: [null] }, { subject: "a".repeat(51) }]) {
        assert.equal(parseReward({ ...good, ...broken }), null, JSON.stringify(broken))
    }
})

const POST: SitePostForm = {
    id: null, kind: "news", slug: "mo-cua", title: "Mở cửa", summary: "", body: "x",
    image_url: "", link_url: "", sort_order: 0, status: "draft", publish_at: null,
}

test("nothing typed into a post becomes a tag or a script address", () => {
    const html = renderBody(
        `<script>alert(1)</script>\n\n**<img src=x onerror=a>**\n\n[x](javascript:alert(1)) [y](https://a.vn/"onclick="x) [z](//evil.vn)\n\n## <i>\n\n- <b>`
    )
    const tags = [...html.matchAll(/<\/?([a-z0-9]+)([^>]*)>/g)]
    assert.ok(tags.every(tag => ["p", "strong", "h2", "ul", "li", "br"].includes(tag[1]) && !tag[2]), html)
})

test("the few marks of a post are drawn", () => {
    assert.equal(
        renderBody("## Tin\r\n\r\n- a\r\n- **b**\n\nx\n[c](https://a.vn/?a=1&b=2)"),
        `<h2>Tin</h2>\n<ul><li>a</li><li><strong>b</strong></li></ul>\n<p>x<br><a href="https://a.vn/?a=1&amp;b=2" rel="noopener nofollow">c</a></p>`
    )
})

test("a post is checked before it is stored", () => {
    assert.equal(postProblem(POST), null)
    for (const broken of [
        { kind: "constructor" }, { status: "live" }, { title: " " }, { slug: "Mở cửa" }, { slug: "../a" },
        { image_url: "javascript:x" }, { link_url: "http://a.vn" }, { kind: "banner" }, { kind: "link" },
        { sort_order: 0.5 }, { publish_at: "mai" }, { body: "a".repeat(20_001) }, { summary: null },
    ]) {
        assert.ok(postProblem({ ...POST, ...broken }), JSON.stringify(broken))
    }
    assert.ok(postProblem(null))
})

test("publishing without a time means now, a draft gets no time", () => {
    assert.equal(postRow(POST, NOW).publish_at, null)
    assert.equal(postRow({ ...POST, status: "published" }, NOW).publish_at, NOW.toISOString())
})

test("the address of a post comes from its title", () => {
    assert.equal(slugOf("Mở cửa Đấu trường, ngày 5/1!"), "mo-cua-dau-truong-ngay-5-1")
    assert.equal(slugOf("!!!"), "")
})
