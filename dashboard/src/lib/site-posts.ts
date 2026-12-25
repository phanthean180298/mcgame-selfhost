/**
 * Posts of the web page. The writer types plain text with a few marks; the HTML is built here from
 * escaped text only, so nothing typed can become a tag. No imports, so tests can load this file.
 */

export type PostKind = "news" | "event" | "guide" | "banner" | "link"
export type PostStatus = "draft" | "published" | "hidden"

export type SitePostForm = {
    id: number | null
    kind: PostKind
    slug: string
    title: string
    summary: string
    body: string
    image_url: string
    link_url: string
    sort_order: number
    status: PostStatus
    publish_at: string | null
}

export type SitePost = Omit<SitePostForm, "id" | "image_url" | "link_url"> & {
    id: number
    image_url: string | null
    link_url: string | null
    updated_by: string
    updated_at: string
}

export const KIND_LABELS: Record<PostKind, string> = {
    news: "Tin tức",
    event: "Sự kiện",
    guide: "Hướng dẫn",
    banner: "Ảnh đầu trang",
    link: "Liên kết tải",
}

export const STATUS_LABELS: Record<PostStatus, string> = {
    draft: "Nháp",
    published: "Đăng",
    hidden: "Ẩn",
}

const [MAX_SLUG, MAX_TITLE, MAX_SUMMARY, MAX_BODY] = [80, 120, 300, 20_000]
const MAX_SORT = 9_999
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const ADDRESS = /^(https:\/\/|\/(?!\/))[^\s"'<>\\]+$/
const ENTITIES: Readonly<Record<string, string>> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
}

export function isAddress(text: string): boolean {
    return ADDRESS.test(text)
}

/** "Mở cửa ngày Tết" becomes "mo-cua-ngay-tet". */
export function slugOf(title: string): string {
    return title
        .toLowerCase()
        .replaceAll("đ", "d")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, MAX_SLUG)
        .replace(/^-+|-+$/g, "")
}

function escapeText(text: string): string {
    return text.replace(/[&<>"']/g, mark => ENTITIES[mark])
}

/** **bold** and [text](address). Everything else is text. */
function renderLine(line: string): string {
    const parts = line.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/)
    return parts
        .map(part => {
            const bold = /^\*\*([^*]+)\*\*$/.exec(part)
            if (bold) return `<strong>${escapeText(bold[1])}</strong>`
            const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
            if (link && isAddress(link[2])) {
                return `<a href="${escapeText(link[2])}" rel="noopener nofollow">${escapeText(link[1])}</a>`
            }
            return escapeText(part)
        })
        .join("")
}

function renderBlock(block: string): string {
    const lines = block.split("\n")
    if (lines.length === 1 && lines[0].startsWith("## ")) {
        return `<h2>${renderLine(lines[0].slice(3))}</h2>`
    }
    if (lines.every(line => line.startsWith("- "))) {
        const items = lines.map(line => `<li>${renderLine(line.slice(2))}</li>`)
        return `<ul>${items.join("")}</ul>`
    }
    return `<p>${lines.map(renderLine).join("<br>")}</p>`
}

export function renderBody(body: string): string {
    return body
        .replace(/\r\n?/g, "\n")
        .split(/\n\s*\n/)
        .map(block => block.trim())
        .filter(Boolean)
        .map(renderBlock)
        .join("\n")
}

function isTextWithin(value: unknown, least: number, most: number) {
    if (typeof value !== "string") return false
    const length = [...value.trim()].length
    return length >= least && length <= most
}

function oneOf(labels: object, value: unknown): boolean {
    return typeof value === "string" && Object.hasOwn(labels, value)
}

export function postProblem(raw: unknown): string | null {
    if (!raw || typeof raw !== "object") return "Thiếu nội dung"
    const post = raw as Record<string, unknown>
    if (!oneOf(KIND_LABELS, post.kind) || !oneOf(STATUS_LABELS, post.status)) {
        return "Loại hoặc trạng thái không đúng"
    }
    if (!isTextWithin(post.title, 1, MAX_TITLE)) {
        return `Tiêu đề cần 1 đến ${MAX_TITLE} ký tự`
    }
    const slug = post.slug
    if (typeof slug !== "string" || slug.length > MAX_SLUG || !SLUG.test(slug)) {
        return "Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang"
    }
    if (!isTextWithin(post.summary, 0, MAX_SUMMARY)) {
        return `Tóm tắt tối đa ${MAX_SUMMARY} ký tự`
    }
    if (!isTextWithin(post.body, 0, MAX_BODY)) {
        return `Nội dung tối đa ${MAX_BODY.toLocaleString("vi-VN")} ký tự`
    }
    for (const address of [post.image_url, post.link_url]) {
        if (typeof address !== "string" || (address && !isAddress(address))) {
            return "Địa chỉ ảnh và liên kết phải bắt đầu bằng https:// hoặc /"
        }
    }
    if (post.kind === "banner" && !post.image_url) {
        return "Ảnh đầu trang cần địa chỉ ảnh"
    }
    if (post.kind === "link" && !post.link_url) {
        return "Liên kết tải cần địa chỉ liên kết"
    }
    const order = post.sort_order
    if (!Number.isSafeInteger(order) || Math.abs(order as number) > MAX_SORT) {
        return "Thứ tự không đúng"
    }
    const time = post.publish_at
    const isTime =
        time === null ||
        (typeof time === "string" && !Number.isNaN(Date.parse(time)))
    return isTime ? null : "Giờ đăng không đúng"
}

/** The row to store. Publishing without a time means now. */
export function postRow(post: SitePostForm, now: Date) {
    return {
        kind: post.kind,
        slug: post.slug,
        title: post.title.trim(),
        summary: post.summary.trim(),
        body: post.body.trim(),
        body_html: renderBody(post.body),
        image_url: post.image_url || null,
        link_url: post.link_url || null,
        sort_order: post.sort_order,
        status: post.status,
        publish_at:
            post.publish_at ??
            (post.status === "published" ? now.toISOString() : null),
        updated_at: now.toISOString(),
    }
}

export function describePost(post: SitePost, now: Date): string {
    const isLater = post.publish_at && new Date(post.publish_at) > now
    return post.status === "published" && isLater
        ? "Chờ tới giờ đăng"
        : { draft: "Nháp", published: "Đang hiện", hidden: "Đang ẩn" }[
              post.status
          ]
}
