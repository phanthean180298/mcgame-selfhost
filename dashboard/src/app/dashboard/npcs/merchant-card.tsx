"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { NumberField, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { EventRow } from "@/lib/events"
import { MERCHANT_RULES, MERCHANTS } from "@/lib/npc-week"
import { describeNpc, type NpcRow } from "@/lib/npcs"
import {
    type RewardRow,
    type RewardTable,
    rowsProblem,
} from "@/lib/reward-tables"
import { fetchAPI } from "@/services/api"

type Tables = { tables: Pick<RewardTable, "id" | "definition">[] }
type Rules = { table: RewardTable; version: number }

const COUNTS = ["at_once", "wait", "stay"]

/** The secret merchants as one group: their hours, and how many stand on the maps. */
export function MerchantCard({
    npcs,
    events,
    onSchedule,
}: {
    npcs: NpcRow[]
    events: EventRow[]
    onSchedule: () => void
}) {
    const queryClient = useQueryClient()
    const [draft, setDraft] = useState<RewardRow | null>(null)
    const tables = useQuery({
        queryKey: ["gift-tables"],
        queryFn: () => fetchAPI<Tables>(DASHBOARD_API_ENDPOINTS.giftTables),
    })
    const id = tables.data?.tables.find(
        table => table.definition.key === MERCHANT_RULES
    )?.id
    const { data, error } = useQuery({
        queryKey: ["gift-table", id],
        queryFn: () =>
            fetchAPI<Rules>(DASHBOARD_API_ENDPOINTS.giftTable(id ?? 0)),
        enabled: id !== undefined,
    })
    const save = useMutation({
        mutationFn: (row: RewardRow) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.giftTable(id ?? 0), {
                method: "PUT",
                body: JSON.stringify({
                    rows: [row],
                    version: data?.version,
                    reason: "Sửa ở trang NPC sự kiện",
                }),
            }),
        onSuccess: () => {
            setDraft(null)
            void queryClient.invalidateQueries({ queryKey: ["gift-table", id] })
            void queryClient.invalidateQueries({ queryKey: ["gift-tables"] })
        },
    })

    const plans = [
        ...new Set(
            npcs
                .filter(row => MERCHANTS.includes(row.npc_id))
                .map(row => describeNpc(row, events))
        ),
    ]
    const definition = data?.table.definition
    const row = draft ?? (data?.table.state ?? data?.table.defaults)?.[0]
    const problem = definition && row ? rowsProblem(definition, [row]) : null

    return (
        <Card>
            <CardHeader>
                <CardTitle>Thương Nhân Thần Bí</CardTitle>
                <p className="text-sm text-muted-foreground">
                    {MERCHANTS.length} thương nhân, mỗi người một bản đồ, thay
                    nhau xuất hiện trong giờ mở. Ai được tìm thấy trước thì
                    người đó nhận quà rồi thương nhân biến mất.
                </p>
            </CardHeader>
            <CardContent className="space-y-4">
                <p>
                    Lịch hiện tại:{" "}
                    {plans.length === 1 ? plans[0] : "mỗi con một lịch riêng"}
                </p>
                <Button type="button" variant="outline" onClick={onSchedule}>
                    Đặt lịch cho cả {MERCHANTS.length} thương nhân
                </Button>
                <Problem error={tables.error ?? error} />
                {tables.data && id === undefined ? (
                    <p className="text-sm text-muted-foreground">
                        Máy chủ game chưa có bảng số lượng của thương nhân, cần
                        chạy bản mới.
                    </p>
                ) : null}
                {definition && row ? (
                    <form
                        className="space-y-4"
                        onSubmit={event => {
                            event.preventDefault()
                            save.mutate(row)
                        }}
                    >
                        <div className="grid gap-4 sm:grid-cols-3">
                            {definition.fields
                                .filter(field => COUNTS.includes(field.key))
                                .map(field => (
                                    <NumberField
                                        key={field.key}
                                        id={`merchant-${field.key}`}
                                        label={field.label}
                                        value={row[field.key]}
                                        onChange={value =>
                                            setDraft({
                                                ...row,
                                                [field.key]: value,
                                            })
                                        }
                                    />
                                ))}
                        </div>
                        {problem ? (
                            <p role="alert" className="text-destructive">
                                {problem}
                            </p>
                        ) : null}
                        <Problem error={save.error} />
                        <Button
                            type="submit"
                            disabled={!draft || !!problem || save.isPending}
                        >
                            Lưu số lượng và thời gian
                        </Button>
                    </form>
                ) : null}
            </CardContent>
        </Card>
    )
}
