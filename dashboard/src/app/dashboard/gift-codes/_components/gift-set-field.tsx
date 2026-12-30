"use client"

import { useQuery } from "@tanstack/react-query"

import { Field, Problem, SELECT_CLASS } from "@/components/donate/form-parts"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { giftsOf } from "@/lib/gift-sets"
import { GIFT_SETS } from "@/lib/gift-sets-data"
import { fetchAPI } from "@/services/api"

import { createRewardDraft, type GiftCodeRewardDraft } from "../_lib/rewards"

const ITEM_TABLE = 29

/** Adds a whole set from the web, if somebody switched it on. A code can carry things, not equipment. */
export function GiftSetField({
    disabled,
    onAdd,
}: {
    disabled: boolean
    onAdd: (drafts: GiftCodeRewardDraft[]) => void
}) {
    const states = useQuery({
        queryKey: ["gift-sets"],
        queryFn: () =>
            fetchAPI<{ on: { key: string }[] }>(
                DASHBOARD_API_ENDPOINTS.giftSets
            ),
    })
    const on = new Set(states.data?.on.map(one => one.key))
    const sets = GIFT_SETS.filter(set => on.has(set.key))

    function handleChoose(key: string) {
        const set = sets.find(one => one.key === key)
        if (!set) return
        onAdd(
            giftsOf(set)
                .filter(gift => gift.table === ITEM_TABLE)
                .map(gift => ({
                    ...createRewardDraft("item"),
                    itemId: String(gift.id),
                    count: String(gift.count),
                    itemName: gift.name,
                    itemSearch: gift.name,
                }))
        )
    }

    return (
        <div className="max-w-sm">
            <Field id="code-gift-set" label="Thêm cả bộ quà đang bật">
                <select
                    id="code-gift-set"
                    className={SELECT_CLASS}
                    value=""
                    disabled={disabled || sets.length === 0}
                    onChange={event => handleChoose(event.target.value)}
                >
                    <option value="">
                        {sets.length > 0
                            ? "Chọn bộ quà"
                            : "Chưa bật bộ nào ở trang Mọi nguồn quà"}
                    </option>
                    {sets.map(set => (
                        <option key={set.key} value={set.key}>
                            {set.title}
                        </option>
                    ))}
                </select>
            </Field>
            <Problem error={states.error} />
        </div>
    )
}
