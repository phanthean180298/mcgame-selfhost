"use client"

import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { formatBytes, isBackupLate } from "@/lib/snapshot"
import { fetchAPI } from "@/services/api"

const REFRESH_MS = 60_000

type BackupState = {
    now: string
    server: {
        last_ok_at: string | null
        last_full_copy_at: string | null
        bytes: number
        last_error: string | null
        last_error_at: string | null
    } | null
    characters: {
        copies: number
        characters: number
        bytes: number
        oldest_at: string | null
        newest_at: string | null
    }
}

function formatTime(value: string | null | undefined): string {
    return value
        ? new Date(value).toLocaleString("vi-VN", {
              timeZone: "Asia/Ho_Chi_Minh",
          })
        : "Chưa có"
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
    return (
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
            {rows.map(([label, value]) => (
                <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="tabular-nums break-words">{value}</dd>
                </div>
            ))}
        </dl>
    )
}

function State({ state }: { state: BackupState }) {
    const { server, characters, now } = state
    const isLate = isBackupLate(server?.last_ok_at ?? null, now)
    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>Cả server, chạy liên tục</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {isLate ? (
                        <p role="alert" className="text-destructive">
                            Hơn 5 phút chưa có bản sao lưu mới. Cần kiểm tra
                            mcgame-db-backup.
                        </p>
                    ) : (
                        <p role="status">Đang chạy tốt.</p>
                    )}
                    <Facts
                        rows={[
                            [
                                "Lần cuối thành công",
                                formatTime(server?.last_ok_at),
                            ],
                            [
                                "Bản đầy đủ gần nhất",
                                formatTime(server?.last_full_copy_at),
                            ],
                            ["Dung lượng", formatBytes(server?.bytes ?? 0)],
                            [
                                "Lỗi gần nhất",
                                server?.last_error
                                    ? `${formatTime(server.last_error_at)}: ${server.last_error}`
                                    : "Không có",
                            ],
                        ]}
                    />
                    <p className="text-sm text-muted-foreground">
                        Giữ 14 ngày. Khôi phục cả server làm mọi người mất tiến
                        độ, nên chỉ chạy bằng lệnh trên máy chủ, không có nút ở
                        đây.
                    </p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Từng nhân vật, mỗi 2 giờ</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <Facts
                        rows={[
                            [
                                "Số bản lưu",
                                `${characters.copies.toLocaleString("vi-VN")} bản của ${characters.characters.toLocaleString("vi-VN")} nhân vật`,
                            ],
                            ["Bản mới nhất", formatTime(characters.newest_at)],
                            ["Bản cũ nhất", formatTime(characters.oldest_at)],
                            ["Dung lượng", formatBytes(characters.bytes)],
                        ]}
                    />
                    <p className="text-sm text-muted-foreground">
                        Xem và khôi phục ở trang của từng người chơi, mục Bản
                        lưu.
                    </p>
                </CardContent>
            </Card>
        </>
    )
}

export default function BackupPage() {
    const { data, isLoading, error } = useQuery({
        queryKey: ["backup-state"],
        queryFn: () => fetchAPI<BackupState>(DASHBOARD_API_ENDPOINTS.backup),
        refetchInterval: REFRESH_MS,
    })
    return (
        <div className="space-y-6">
            {isLoading ? <p role="status">Đang tải…</p> : null}
            {error ? (
                <p role="alert" className="text-destructive">
                    {error.message}
                </p>
            ) : null}
            {data ? <State state={data} /> : null}
        </div>
    )
}
