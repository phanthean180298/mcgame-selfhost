import { formatNumber } from "@/components/donate/form-parts"

export type ItemUsage = {
    held: number
    owners: number
    shops: number
    cheapest_silver: number | null
    quests: number
    monsters: number
    bags: number
    rule: string | null
    rows: number
}

/** Where an item comes from and who holds it, to read before a change. */
export function UsageList({ usage }: { usage: ItemUsage }) {
    const places = [
        [usage.shops, "cửa hàng bán"],
        [usage.quests, "nhiệm vụ thưởng"],
        [usage.monsters, "quái rơi"],
        [usage.bags, "túi chứa"],
    ] as const
    const used = places.filter(([count]) => count > 0)
    return (
        <p className="text-sm text-muted-foreground">
            {usage.owners > 0
                ? `${formatNumber(usage.owners)} nhân vật đang giữ ${formatNumber(usage.held)} cái.`
                : "Chưa nhân vật nào giữ."}{" "}
            {used.length > 0
                ? `Có ${used.map(([count, what]) => `${formatNumber(count)} ${what}`).join(", ")}.`
                : "Không có cửa hàng, nhiệm vụ, quái hay túi nào cho ra."}
        </p>
    )
}
