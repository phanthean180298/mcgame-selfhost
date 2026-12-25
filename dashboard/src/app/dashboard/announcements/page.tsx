"use client"

import { useState } from "react"
import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query"

import { AnnouncementForm } from "@/app/dashboard/announcements/announcement-form"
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
import {
    type Announcement,
    describeState,
    HISTORY_SIZE,
    KIND_LABELS,
} from "@/lib/announcements"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["announcements"]
const REFRESH_MS = 5_000

function describeTimes(row: Announcement): string {
    const until = row.until ? `, đến ${formatTime(row.until)}` : ""
    const every = row.every_minutes ? `, mỗi ${row.every_minutes} phút` : ""
    return `${formatTime(row.send_at)}${every}${until}`
}

export default function AnnouncementsPage() {
    const queryClient = useQueryClient()
    const [page, setPage] = useState(0)
    const list = useQuery({
        queryKey: [...QUERY_KEY, page],
        queryFn: () =>
            fetchAPI<{ rows: Announcement[] }>(
                `${DASHBOARD_API_ENDPOINTS.announcements}?page=${page}`
            ),
        placeholderData: keepPreviousData,
        refetchInterval: REFRESH_MS,
    })
    const cancel = useMutation({
        mutationFn: (id: number) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.announcement(id), {
                method: "DELETE",
            }),
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })
    const rows = list.data?.rows ?? []
    const now = new Date()

    return (
        <div className="space-y-5">
            <Card>
                <CardHeader>
                    <CardTitle>Thông báo mới</CardTitle>
                </CardHeader>
                <CardContent>
                    <AnnouncementForm queryKey={QUERY_KEY} />
                </CardContent>
            </Card>
            <section className="space-y-3" aria-labelledby="news-history">
                <h2 id="news-history" className="text-lg font-semibold">
                    Đang chờ và lịch sử
                </h2>
                <Problem error={list.error ?? cancel.error} />
                {list.isLoading ? <p role="status">Đang tải…</p> : null}
                {list.data && rows.length === 0 ? (
                    <p className="text-muted-foreground">
                        Chưa có thông báo nào.
                    </p>
                ) : null}
                {rows.length > 0 ? (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nội dung</TableHead>
                                <TableHead>Giờ gửi</TableHead>
                                <TableHead>Trạng thái</TableHead>
                                <TableHead>Người đặt</TableHead>
                                <TableHead />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map(row => (
                                <TableRow key={row.id}>
                                    <TableCell className="max-w-md whitespace-normal">
                                        <p>{row.body}</p>
                                        <p className="text-sm text-muted-foreground">
                                            {KIND_LABELS[row.kind]}
                                        </p>
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        {describeTimes(row)}
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        <p>{describeState(row, now)}</p>
                                        {row.last_sent ? (
                                            <p className="text-sm text-muted-foreground">
                                                {`Gửi ${formatNumber(row.sends)} lần, lần cuối ${formatTime(row.last_sent)}, lúc đó ${formatNumber(row.last_reached ?? 0)} người đang chơi`}
                                            </p>
                                        ) : null}
                                    </TableCell>
                                    <TableCell>
                                        {row.created_by}
                                        {row.cancelled_by
                                            ? `, ${row.cancelled_by} hủy`
                                            : ""}
                                    </TableCell>
                                    <TableCell>
                                        {row.status === "waiting" ? (
                                            <Button
                                                variant="outline"
                                                disabled={cancel.isPending}
                                                onClick={() =>
                                                    cancel.mutate(row.id)
                                                }
                                            >
                                                Hủy
                                            </Button>
                                        ) : null}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                ) : null}
                <Pager
                    page={page}
                    size={HISTORY_SIZE}
                    total={rows[0]?.total ?? 0}
                    onChange={setPage}
                />
            </section>
        </div>
    )
}
