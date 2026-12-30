"use client"

import type { ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { usePlayerAction } from "@/hooks/use-player-detail"
import { fetchAPI } from "@/services/api"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { CURRENCY_NAMES } from "@/lib/snapshot"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"

type CurrencyRow = {
    id: number
    currency: string
    delta: number
    balance: number
    reason: string | null
    created_at: string
}

type ItemRow = {
    id: number
    item_id: number
    template_id: number
    action: string
    from_character_id: number | null
    to_character_id: number | null
    old_count: number | null
    new_count: number | null
    reason: string | null
    created_at: string
}

type GmRow = {
    id: number
    actor: string
    action: string
    reason: string | null
    succeeded: boolean | null
    created_at: string
}

type PlayerHistory = {
    currency: CurrencyRow[]
    items: ItemRow[]
    gm: GmRow[]
}

const EMPTY = "–"

function formatTime(value: string): string {
    return new Date(value).toLocaleString("vi-VN")
}

function formatOutcome(succeeded: boolean | null): string {
    if (succeeded === null) return "Chưa xong"
    return succeeded ? "Xong" : "Lỗi"
}

function HistoryTable({
    title,
    columns,
    rows,
}: {
    title: string
    columns: string[]
    rows: { key: number; cells: ReactNode[] }[]
}) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent>
                {rows.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Chưa có ghi chép nào.
                    </p>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                {columns.map(column => (
                                    <TableHead key={column}>{column}</TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map(row => (
                                <TableRow key={row.key}>
                                    {row.cells.map((cell, index) => (
                                        <TableCell
                                            key={columns[index]}
                                            className="tabular-nums"
                                        >
                                            {cell}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </CardContent>
        </Card>
    )
}

/** Latest 100 currency changes, item changes and GM actions of one player. */
export function HistoryTab({ playerId }: { playerId: number }) {
    const { data, isLoading, error } = useQuery({
        queryKey: ["player-history", playerId],
        queryFn: () =>
            fetchAPI<PlayerHistory>(
                DASHBOARD_API_ENDPOINTS.playerHistory(playerId)
            ),
    })

    const queryClient = useQueryClient()
    const action = usePlayerAction(playerId)
    const restore = (ledgerId: number) =>
        action.mutate(
            { action: "restore_item", payload: { ledgerId } },
            {
                onSuccess: () =>
                    void queryClient.invalidateQueries({
                        queryKey: ["player-history", playerId],
                    }),
            }
        )

    if (isLoading) return <p role="status">Đang tải lịch sử…</p>
    if (error || !data) {
        return (
            <p role="alert" className="text-destructive">
                {error?.message ?? "Không tải được lịch sử."}
            </p>
        )
    }

    return (
        <div className="space-y-4">
            <HistoryTable
                title="Tiền"
                columns={["Lúc", "Loại tiền", "Thay đổi", "Số dư", "Nguồn"]}
                rows={data.currency.map(row => ({
                    key: row.id,
                    cells: [
                        formatTime(row.created_at),
                        CURRENCY_NAMES[row.currency] ?? row.currency,
                        row.delta > 0
                            ? `+${row.delta.toLocaleString("vi-VN")}`
                            : row.delta.toLocaleString("vi-VN"),
                        row.balance.toLocaleString("vi-VN"),
                        row.reason ?? EMPTY,
                    ],
                }))}
            />
            <HistoryTable
                title="Vật phẩm"
                columns={[
                    "Lúc",
                    "Vật phẩm",
                    "Mẫu",
                    "Việc",
                    "Số lượng",
                    "Từ",
                    "To",
                    "Nguồn",
                    "Trả lại",
                ]}
                rows={data.items.map(row => ({
                    key: row.id,
                    cells: [
                        formatTime(row.created_at),
                        row.item_id,
                        row.template_id,
                        row.action,
                        `${row.old_count ?? 0} to ${row.new_count ?? 0}`,
                        row.from_character_id ?? EMPTY,
                        row.to_character_id ?? EMPTY,
                        row.reason ?? EMPTY,
                        row.action === "delete" ? (
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={action.isPending}
                                onClick={() => restore(row.id)}
                            >
                                Trả lại
                            </Button>
                        ) : (
                            EMPTY
                        ),
                    ],
                }))}
            />
            <HistoryTable
                title="Việc của quản trị"
                columns={["Lúc", "GM", "Việc", "Lý do", "Kết quả"]}
                rows={data.gm.map(row => ({
                    key: row.id,
                    cells: [
                        formatTime(row.created_at),
                        row.actor,
                        row.action,
                        row.reason ?? EMPTY,
                        formatOutcome(row.succeeded),
                    ],
                }))}
            />
        </div>
    )
}
