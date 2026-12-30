"use client"

import { useState } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"

import { RecallGift } from "@/app/dashboard/mail/recall-gift"
import {
    formatNumber,
    formatTime,
    Problem,
} from "@/components/donate/form-parts"
import { Pager } from "@/components/pager"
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
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { canRecall, type GiftSend, giftText, sendState } from "@/lib/gift-sends"
import { PAGE_SIZE } from "@/lib/watch"
import { fetchAPI } from "@/services/api"

const REFRESH_MS = 10_000

export function SentMails() {
    const queryClient = useQueryClient()
    const [page, setPage] = useState(0)
    const [open, setOpen] = useState("")
    const list = useQuery({
        queryKey: ["gift-sends", page],
        queryFn: () =>
            fetchAPI<{ rows: GiftSend[] }>(
                `${DASHBOARD_API_ENDPOINTS.mails}?page=${page}`
            ),
        placeholderData: keepPreviousData,
        refetchInterval: REFRESH_MS,
    })
    const rows = list.data?.rows ?? []
    const chosen = rows.find(row => row.batch === open)

    return (
        <Card>
            <CardHeader>
                <CardTitle>Nhật ký gửi quà</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <Problem error={list.error} />
                {list.isLoading ? <p role="status">Đang tải…</p> : null}
                {list.isSuccess && rows.length === 0 ? (
                    <p>Chưa gửi thư hay quà nào.</p>
                ) : null}
                {chosen ? (
                    <RecallGift
                        key={chosen.batch}
                        send={chosen}
                        onDone={() =>
                            void queryClient.invalidateQueries({
                                queryKey: ["gift-sends"],
                            })
                        }
                        onClose={() => setOpen("")}
                    />
                ) : null}
                {rows.length > 0 ? (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Lúc</TableHead>
                                <TableHead>Tiêu đề và quà</TableHead>
                                <TableHead>Gửi cho</TableHead>
                                <TableHead className="text-right">
                                    Thư đã nhận
                                </TableHead>
                                <TableHead className="text-right">
                                    Thư chưa nhận
                                </TableHead>
                                <TableHead>Tình trạng</TableHead>
                                <TableHead>Người gửi</TableHead>
                                <TableHead>
                                    <span className="sr-only">Thu hồi</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map(row => (
                                <TableRow key={row.batch}>
                                    <TableCell>
                                        {formatTime(row.created_at)}
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        <span className="font-medium">
                                            {row.subject}
                                        </span>
                                        <span className="block text-sm text-muted-foreground">
                                            {giftText(row.gifts)}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        {row.is_everyone
                                            ? "Mọi nhân vật"
                                            : `${formatNumber(row.recipients?.length ?? 0)} nhân vật`}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {formatNumber(row.claimed)}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {formatNumber(row.waiting)}
                                    </TableCell>
                                    <TableCell>{sendState(row)}</TableCell>
                                    <TableCell>{row.created_by}</TableCell>
                                    <TableCell>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={!canRecall(row)}
                                            onClick={() => setOpen(row.batch)}
                                        >
                                            Thu hồi
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                ) : null}
                <Pager
                    page={page}
                    size={PAGE_SIZE}
                    total={rows[0]?.total ?? 0}
                    onChange={setPage}
                />
            </CardContent>
        </Card>
    )
}
