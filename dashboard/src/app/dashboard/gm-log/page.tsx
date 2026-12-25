"use client"

import { type FormEvent, useState } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"

import { type GmLogRow, LogTable } from "@/app/dashboard/gm-log/log-table"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fetchAPI } from "@/services/api"

type LogPage = { rows: GmLogRow[]; hasMore: boolean }

const FIELDS = [
    { name: "actor", label: "Người làm", type: "text" },
    { name: "action", label: "Hành động", type: "text" },
    { name: "target", label: "Mã nhân vật", type: "number" },
    { name: "day", label: "Ngày", type: "date" },
] as const

function readForm(form: HTMLFormElement): string {
    const entries = [...new FormData(form).entries()]
        .map(([name, value]) => [name, String(value).trim()])
        .filter(([, value]) => value)
    return new URLSearchParams(entries).toString()
}

export default function GmLogPage() {
    const [search, setSearch] = useState("")
    const log = useInfiniteQuery({
        queryKey: ["gm-log", search],
        initialPageParam: 0,
        queryFn: ({ pageParam }) => {
            const params = new URLSearchParams(search)
            if (pageParam) params.set("before", String(pageParam))
            return fetchAPI<LogPage>(
                `${DASHBOARD_API_ENDPOINTS.gmLog}?${params}`
            )
        },
        getNextPageParam: page =>
            page.hasMore ? page.rows.at(-1)?.id : undefined,
    })
    const rows = log.data?.pages.flatMap(page => page.rows) ?? []

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setSearch(readForm(event.currentTarget))
    }

    return (
        <Card>
            <CardContent className="space-y-4 pt-6">
                <form
                    className="flex flex-wrap items-end gap-3"
                    onSubmit={handleSubmit}
                    onReset={() => setSearch("")}
                >
                    {FIELDS.map(field => (
                        <div key={field.name} className="space-y-1">
                            <Label htmlFor={`log-${field.name}`}>
                                {field.label}
                            </Label>
                            <Input
                                id={`log-${field.name}`}
                                name={field.name}
                                type={field.type}
                                min={field.type === "number" ? 1 : undefined}
                                maxLength={100}
                            />
                        </div>
                    ))}
                    <Button type="submit">Lọc</Button>
                    <Button type="reset" variant="outline">
                        Bỏ lọc
                    </Button>
                </form>

                {log.isLoading ? <p role="status">Đang tải nhật ký…</p> : null}
                {log.error ? (
                    <p role="alert" className="text-destructive">
                        {log.error.message}
                    </p>
                ) : null}
                {log.data && rows.length === 0 ? (
                    <p className="text-muted-foreground">
                        Không có dòng nào khớp.
                    </p>
                ) : null}
                {rows.length > 0 ? <LogTable rows={rows} /> : null}
                {log.hasNextPage ? (
                    <Button
                        variant="outline"
                        disabled={log.isFetchingNextPage}
                        onClick={() => void log.fetchNextPage()}
                    >
                        {log.isFetchingNextPage ? "Đang tải…" : "Xem cũ hơn"}
                    </Button>
                ) : null}
            </CardContent>
        </Card>
    )
}
