"use client"

import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { AlertCard } from "@/app/dashboard/alerts/alert-card"
import { MailRules } from "@/app/dashboard/alerts/mail-rules"
import { Field, Problem, SELECT_CLASS } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    type AlertRow,
    KIND_LABELS,
    PAGE_SIZE,
    STATUS_LABELS,
} from "@/lib/watch"
import { fetchAPI } from "@/services/api"

export default function AlertsPage() {
    const [status, setStatus] = useState("new")
    const [kind, setKind] = useState("")
    const [page, setPage] = useState(0)
    const params = new URLSearchParams({
        status,
        kind,
        page: String(page),
    }).toString()
    const alerts = useQuery({
        queryKey: ["alerts", params],
        queryFn: () =>
            fetchAPI<{ rows: AlertRow[] }>(
                `${DASHBOARD_API_ENDPOINTS.alerts}?${params}`
            ),
        placeholderData: keepPreviousData,
    })
    const rows = alerts.data?.rows ?? []
    const total = rows[0]?.total ?? 0

    return (
        <div className="space-y-10">
            <section className="space-y-4" aria-label="Danh sách cảnh báo">
                <p className="max-w-prose text-sm text-muted-foreground">
                    Cảnh báo chỉ là dấu hiệu để xem lại, hệ thống không tự khóa
                    ai. Dùng nút Auto của trò chơi là hợp lệ. Mỗi 5 phút kiểm
                    tra một lần. Cảnh báo đã xử lý hoặc bỏ qua sẽ không hiện lại
                    trong 7 ngày.
                </p>
                <div className="flex flex-wrap gap-3">
                    <Field id="alert-status" label="Trạng thái">
                        <select
                            id="alert-status"
                            className={SELECT_CLASS}
                            value={status}
                            onChange={event => {
                                setStatus(event.target.value)
                                setPage(0)
                            }}
                        >
                            {Object.entries(STATUS_LABELS).map(
                                ([value, label]) => (
                                    <option key={value} value={value}>
                                        {label}
                                    </option>
                                )
                            )}
                            <option value="">Tất cả</option>
                        </select>
                    </Field>
                    <Field id="alert-kind" label="Loại">
                        <select
                            id="alert-kind"
                            className={SELECT_CLASS}
                            value={kind}
                            onChange={event => {
                                setKind(event.target.value)
                                setPage(0)
                            }}
                        >
                            <option value="">Tất cả</option>
                            {Object.entries(KIND_LABELS).map(
                                ([value, label]) => (
                                    <option key={value} value={value}>
                                        {label}
                                    </option>
                                )
                            )}
                        </select>
                    </Field>
                </div>
                <Problem error={alerts.error} />
                {alerts.isLoading ? <p role="status">Đang tải…</p> : null}
                {alerts.data && rows.length === 0 ? (
                    <p className="text-muted-foreground">
                        Không có cảnh báo nào.
                    </p>
                ) : null}
                <ul className="space-y-3">
                    {rows.map(row => (
                        <AlertCard key={row.id} row={row} />
                    ))}
                </ul>
                {total > PAGE_SIZE || page > 0 ? (
                    <div className="flex gap-3">
                        <Button
                            variant="outline"
                            disabled={page === 0}
                            onClick={() => setPage(page - 1)}
                        >
                            Trang trước
                        </Button>
                        <Button
                            variant="outline"
                            disabled={(page + 1) * PAGE_SIZE >= total}
                            onClick={() => setPage(page + 1)}
                        >
                            Trang sau
                        </Button>
                    </div>
                ) : null}
            </section>
            <MailRules />
        </div>
    )
}
