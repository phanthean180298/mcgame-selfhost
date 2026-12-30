/** Rules of the gift and mail form. One mail carries one thing, so a gift of several things is several mails. */

export const MAIL_LIMITS = {
    subject: 50,
    text: 500,
    money: 1_000_000_000,
    gold: 1_000_000,
    count: 9_999,
    recipients: 1_000,
    gifts: 20,
} as const

const ITEM_TABLE = 29
const GEAR_TABLE = 19

export type MailGift = {
    table: typeof ITEM_TABLE | typeof GEAR_TABLE
    id: number
    name: string
    count: number
}

export type MailRecipient = { id: number; name: string }

export type MailForm = {
    audience: "list" | "all"
    recipients: MailRecipient[]
    subject: string
    text: string
    money: number
    gold: number
    gifts: MailGift[]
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
    recipients: [],
    subject: "",
    text: "",
    money: 0,
    gold: 0,
    gifts: [],
    isBound: true,
}

function isAmount(value: number, max: number): boolean {
    return Number.isSafeInteger(value) && value >= 0 && value <= max
}

/** What is wrong with the form, in words, or null. */
export function mailProblem(form: MailForm): string | null {
    const subject = [...form.subject.trim()].length
    if (subject < 1 || subject > MAIL_LIMITS.subject) {
        return `Tiêu đề cần từ 1 đến ${MAIL_LIMITS.subject} ký tự.`
    }
    if ([...form.text.trim()].length > MAIL_LIMITS.text) {
        return `Nội dung tối đa ${MAIL_LIMITS.text} ký tự.`
    }
    if (form.audience === "list" && form.recipients.length === 0) {
        return "Chọn ít nhất một người nhận."
    }
    if (form.recipients.length > MAIL_LIMITS.recipients) {
        return `Tối đa ${MAIL_LIMITS.recipients} người nhận mỗi lần.`
    }
    if (
        !isAmount(form.money, MAIL_LIMITS.money) ||
        !isAmount(form.gold, MAIL_LIMITS.gold)
    ) {
        return "Số bạc tối đa 1 tỉ, số vàng tối đa 1 triệu."
    }
    if (form.gifts.length > MAIL_LIMITS.gifts) {
        return `Tối đa ${MAIL_LIMITS.gifts} món mỗi lần gửi.`
    }
    const wrong = form.gifts.find(
        gift => gift.count < 1 || !isAmount(gift.count, MAIL_LIMITS.count)
    )
    return wrong
        ? `${wrong.name}: số lượng từ 1 đến ${MAIL_LIMITS.count}.`
        : null
}

/** One request for each thing, all of one batch. Money, gold and text go with the first. */
export function buildMailRequests(
    form: MailForm,
    batch: string
): MailRequest[] {
    const problem = mailProblem(form)
    if (problem) throw new Error(problem)
    const gifts: (MailGift | null)[] = form.gifts.length ? form.gifts : [null]
    const ids = new Set(form.recipients.map(recipient => recipient.id))
    return gifts.map((gift, at) => ({
        reference: `${batch}#${at + 1}`,
        audience: form.audience,
        characterIds: form.audience === "all" ? [] : [...ids],
        subject: form.subject.trim(),
        text: form.text.trim(),
        money: at === 0 ? form.money : 0,
        gold: at === 0 ? form.gold : 0,
        itemId: gift?.id ?? 0,
        templateTableId: gift?.table ?? ITEM_TABLE,
        count: gift?.count ?? 0,
        isBound: form.isBound,
    }))
}
