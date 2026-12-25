/** Types and wording of the character copies. No imports, so tests can load it. */

export type SnapshotItem = {
    id: number
    template_id: number
    item_type: number
    then: number
    now: number
    held_back: number
}

export type SnapshotPet = {
    id: number
    name: string
    then: number | null
    now: number | null
}

export type SnapshotMoney = {
    currency: string
    then: number
    now: number
    heldBack: number
}

export type SnapshotDifference = {
    takenAt: string
    items: SnapshotItem[]
    pets: SnapshotPet[]
    level: { then: number | null; now: number | null }
    wallet: SnapshotMoney[]
}

export const COPY_KINDS: Readonly<Record<string, string>> = {
    scheduled: "Mỗi 2 giờ",
    sign_in: "Lúc vào game",
    before_restore: "Trước khi khôi phục",
}

export const CURRENCY_NAMES: Readonly<Record<string, string>> = {
    money: "Bạc",
    money_bind: "Ngân phiếu",
    gold: "Vàng",
    gold_bind: "Kim phiếu",
    honor: "Danh vọng",
}

export function parseId(value: string): number | null {
    const id = Number(value)
    return /^\d+$/.test(value) && Number.isSafeInteger(id) && id > 0 ? id : null
}

/** In character_items 2 is equipment; every other type is a row of the item table. */
const EQUIPMENT_TYPE = 2

/** Equipment and items count their ids separately, so the same id can be both. */
export function templateKey(isEquipment: boolean, templateId: number): string {
    return `${isEquipment ? "equipment" : "item"}:${templateId}`
}

export function itemKey(itemType: number, templateId: number): string {
    return templateKey(itemType === EQUIPMENT_TYPE, templateId)
}

/** What a full restore does to one item. */
export function describeItem(item: SnapshotItem): string {
    const back = item.then - item.held_back
    if (item.then === 0) return "Sẽ mất, có sau bản lưu"
    if (back <= 0) return "Không trả lại, đã đưa cho người khác"
    const change =
        item.now === 0
            ? `Trả lại ${back}`
            : back === item.now
              ? "Giữ nguyên"
              : `Đổi từ ${item.now} về ${back}`
    return item.held_back > 0
        ? `${change}, giữ lại ${item.held_back} đã đưa cho người khác`
        : change
}

export function canRestoreAlone(item: SnapshotItem): boolean {
    return item.then > 0 && item.now === 0 && item.held_back === 0
}

/** Money after a full restore. */
export function moneyAfter(money: SnapshotMoney): number {
    return Math.max(money.then - money.heldBack, 0)
}

const LATE_AFTER_MS = 5 * 60 * 1000

export function isBackupLate(lastOkAt: string | null, now: string): boolean {
    if (!lastOkAt) return true
    return Date.parse(now) - Date.parse(lastOkAt) > LATE_AFTER_MS
}

export function formatBytes(bytes: number): string {
    const megabytes = bytes / 1024 / 1024
    return megabytes >= 1024
        ? `${(megabytes / 1024).toFixed(1)} GB`
        : `${megabytes.toFixed(1)} MB`
}
