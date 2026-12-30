"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { Field, Problem, SELECT_CLASS } from "@/components/donate/form-parts"
import { NumberCell } from "@/components/game-data/number-cell"
import { ThingSearch } from "@/components/game-data/thing-search"
import { Button } from "@/components/ui/button"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { giftsOf } from "@/lib/gift-sets"
import { GIFT_SETS } from "@/lib/gift-sets-data"
import { MAIL_LIMITS, type MailGift } from "@/lib/system-mail"
import { fetchAPI } from "@/services/api"

/** The things of a gift: added one by one, or from a ready-made set that is switched on. */
export function GiftPicker({
    gifts,
    onChange,
    onSubject,
}: {
    gifts: MailGift[]
    onChange: (gifts: MailGift[]) => void
    onSubject: (subject: string) => void
}) {
    const [table, setTable] = useState<MailGift["table"]>(29)
    const states = useQuery({
        queryKey: ["gift-sets"],
        queryFn: () =>
            fetchAPI<{ on: { key: string }[] }>(
                DASHBOARD_API_ENDPOINTS.giftSets
            ),
    })
    const on = new Set(states.data?.on.map(one => one.key))
    const sets = GIFT_SETS.filter(set => on.has(set.key))

    function handleSet(key: string) {
        const set = sets.find(one => one.key === key)
        if (!set) return
        onChange([...gifts, ...giftsOf(set)])
        onSubject(set.title.slice(0, MAIL_LIMITS.subject))
    }

    return (
        <fieldset className="space-y-3 border-t pt-4">
            <legend className="sr-only">Các món quà</legend>
            <p className="max-w-prose text-sm text-muted-foreground">
                Mỗi thư trong game chỉ mang một món, nên quà nhiều món tới tay
                người chơi thành nhiều thư.
            </p>
            {gifts.length > 0 ? (
                <ul className="divide-y border-y">
                    {gifts.map((gift, at) => (
                        <li
                            key={`${gift.table}:${gift.id}:${at}`}
                            className="flex flex-wrap items-center gap-3 py-2"
                        >
                            <span className="min-w-48 flex-1">
                                {gift.name} ({gift.id})
                            </span>
                            <NumberCell
                                label={`Số lượng ${gift.name}`}
                                value={gift.count}
                                isWhole
                                low={1}
                                high={MAIL_LIMITS.count}
                                onChange={count =>
                                    onChange(
                                        gifts.map((one, index) =>
                                            index === at
                                                ? { ...one, count }
                                                : one
                                        )
                                    )
                                }
                            />
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={`Bỏ ${gift.name}`}
                                onClick={() =>
                                    onChange(
                                        gifts.filter((_, index) => index !== at)
                                    )
                                }
                            >
                                Bỏ
                            </Button>
                        </li>
                    ))}
                </ul>
            ) : null}
            <div className="flex flex-wrap items-start gap-4">
                <div className="w-36">
                    <Field id="gift-table" label="Loại món">
                        <select
                            id="gift-table"
                            className={SELECT_CLASS}
                            value={table}
                            onChange={event =>
                                setTable(event.target.value === "19" ? 19 : 29)
                            }
                        >
                            <option value={29}>Vật phẩm</option>
                            <option value={19}>Trang bị</option>
                        </select>
                    </Field>
                </div>
                <div className="min-w-64 flex-1">
                    <ThingSearch
                        label="Thêm món"
                        params={{ table: String(table) }}
                        verb="Thêm"
                        onPick={thing =>
                            onChange([...gifts, { ...thing, table, count: 1 }])
                        }
                    />
                </div>
                <div className="w-72 max-w-full">
                    <Field id="gift-set" label="Hoặc thêm cả bộ quà đang bật">
                        <select
                            id="gift-set"
                            className={SELECT_CLASS}
                            value=""
                            disabled={sets.length === 0}
                            onChange={event => handleSet(event.target.value)}
                        >
                            <option value="">
                                {sets.length > 0
                                    ? "Chọn bộ quà"
                                    : "Chưa bật bộ nào"}
                            </option>
                            {sets.map(set => (
                                <option key={set.key} value={set.key}>
                                    {set.title}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Link
                        href="/dashboard/gifts"
                        className="text-sm underline underline-offset-4"
                    >
                        Bật tắt bộ quà ở trang Quà
                    </Link>
                </div>
            </div>
            <Problem error={states.error} />
        </fieldset>
    )
}
