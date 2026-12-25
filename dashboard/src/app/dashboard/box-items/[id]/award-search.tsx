"use client"

import { useDeferredValue, useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { Field, Problem, SELECT_CLASS } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { BagRow } from "@/lib/bag-contents"
import {
    BOX_ITEM_AWARD_TYPE_OPTIONS,
    BOX_ITEM_CURRENCY_OPTIONS,
    BOX_ITEM_GAME_CURRENCY_OPTIONS,
    boxItemAwardUsesLookup,
} from "@/lib/box-item-awards"
import { buildQueryString, fetchAPI } from "@/services/api"

type Option = { id: number; name: string; subtitle: string }

const MAX_OPTIONS = 12
const EXPERIENCE: Option = { id: 0, name: "Kinh nghiệm", subtitle: "" }

function fixedOptions(type: number, search: string): Option[] {
    if (type === 31) return [EXPERIENCE]
    const source =
        type === 30 ? BOX_ITEM_CURRENCY_OPTIONS : BOX_ITEM_GAME_CURRENCY_OPTIONS
    return source
        .filter(one => one.label.toLowerCase().includes(search.toLowerCase()))
        .map(one => ({ id: Number(one.value), name: one.label, subtitle: "" }))
}

export function AwardSearch({
    onAdd,
}: {
    onAdd: (row: BagRow, name: string) => void
}) {
    const [type, setType] = useState(29)
    const [search, setSearch] = useState("")
    const wanted = useDeferredValue(search.trim())
    const isLookup = boxItemAwardUsesLookup(type)
    const { data, error } = useQuery({
        queryKey: ["award-options", type, wanted],
        enabled: isLookup && wanted.length > 0,
        queryFn: () =>
            fetchAPI<{ items: Option[] }>(
                `${DASHBOARD_API_ENDPOINTS.boxItemAwardOptions}?${buildQueryString({ type, search: wanted, limit: MAX_OPTIONS })}`
            ),
    })
    const options = isLookup ? (data?.items ?? []) : fixedOptions(type, wanted)

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-3">
                <div className="w-52">
                    <Field id="award-type" label="Loại phần thưởng">
                        <select
                            id="award-type"
                            className={SELECT_CLASS}
                            value={type}
                            onChange={event =>
                                setType(Number(event.target.value))
                            }
                        >
                            {BOX_ITEM_AWARD_TYPE_OPTIONS.map(option => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </Field>
                </div>
                <div className="min-w-64 flex-1">
                    <Field id="award-search" label="Tìm theo tên hoặc mã">
                        <Input
                            id="award-search"
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                        />
                    </Field>
                </div>
            </div>
            <Problem error={error} />
            <ul className="flex flex-wrap gap-2">
                {options.map(option => (
                    <li key={option.id}>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            title={option.subtitle}
                            onClick={() =>
                                onAdd(
                                    {
                                        type,
                                        award_id: option.id,
                                        count: 1,
                                        rate: 100,
                                        quality: 0,
                                        pre_name_type: 0,
                                        payload: { guaranteed: true },
                                    },
                                    option.name
                                )
                            }
                        >
                            Thêm {option.name}
                            {type === 31 ? "" : ` (${option.id})`}
                        </Button>
                    </li>
                ))}
            </ul>
        </div>
    )
}
