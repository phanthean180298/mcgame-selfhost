/** Rules of the system mail form. No imports, so `node --test` can load this file directly. */

export const MAIL_LIMITS = {
    subject: 50,
    text: 500,
    money: 1_000_000_000,
    gold: 1_000_000,
    count: 9_999,
    recipients: 1_000,
} as const

export type MailForm = {
    audience: "list" | "all"
    recipients: string
    subject: string
    text: string
    money: string
    gold: string
    itemId: string
    templateTableId: string
    count: string
    isBound: boolean
}

export type MailRequest = {
    reference: string
    audience: "list" | "all"
    characterIds: number[]
    subject: string
    text: string
    money: number
    gold: number
    itemId: number
    templateTableId: number
    count: number
    isBound: boolean
}

export const EMPTY_MAIL: MailForm = {
    audience: "list",
    recipients: "",
    subject: "",
    text: "",
    money: "0",
    gold: "0",
    itemId: "",
    templateTableId: "29",
    count: "1",
    isBound: true,
}

function wholeNumber(raw: string, max: number): number | null {
    const text = raw.trim()
    if (text === "") return 0
    if (!/^\d{1,12}$/.test(text)) return null
    const value = Number(text)
    return value <= max ? value : null
}

function characterIds(raw: string): number[] | null {
    const parts = raw.split(/[\s,;]+/).filter(Boolean)
    if (!parts.every(part => /^[1-9]\d{0,14}$/.test(part))) return null
    return [...new Set(parts.map(Number))]
}

/** Returns the request to send, or the message to show next to the form. */
export function buildMailRequest(
    form: MailForm,
    reference: string
): { request: MailRequest } | { problem: string } {
    const subject = form.subject.trim()
    const text = form.text.trim()
    if (!subject || [...subject].length > MAIL_LIMITS.subject) {
        return { problem: `Subject needs 1 to ${MAIL_LIMITS.subject} characters.` }
    }
    if ([...text].length > MAIL_LIMITS.text) {
        return { problem: `Text can have ${MAIL_LIMITS.text} characters.` }
    }

    const ids = form.audience === "all" ? [] : characterIds(form.recipients)
    if (!ids) return { problem: "Character IDs must be whole numbers." }
    if (form.audience === "list" && ids.length === 0) {
        return { problem: "Enter at least one character ID." }
    }
    if (ids.length > MAIL_LIMITS.recipients) {
        return { problem: `At most ${MAIL_LIMITS.recipients} characters.` }
    }

    const money = wholeNumber(form.money, MAIL_LIMITS.money)
    const gold = wholeNumber(form.gold, MAIL_LIMITS.gold)
    if (money === null || gold === null) {
        return { problem: "Money or gold is not a valid amount." }
    }
    const itemId = wholeNumber(form.itemId, 1_000_000_000)
    const count = wholeNumber(form.count, MAIL_LIMITS.count)
    if (itemId === null || count === null || (itemId > 0 && count < 1)) {
        return { problem: "Item ID or count is not valid." }
    }

    return {
        request: {
            reference,
            audience: form.audience,
            characterIds: ids,
            subject,
            text,
            money,
            gold,
            itemId,
            templateTableId: form.templateTableId === "19" ? 19 : 29,
            count: itemId > 0 ? count : 0,
            isBound: form.isBound,
        },
    }
}
