"use client"

import type { ReactNode } from "react"
import { useMutation } from "@tanstack/react-query"

import { formatTime, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { DataChange } from "@/lib/bag-contents"
import { fetchAPI } from "@/services/api"

/** The last changes of one record. Undoing writes a new change, so an undo can be undone too. */
export function ChangeHistory({
    changes,
    version,
    describe,
    onDone,
}: {
    changes: DataChange[]
    version: number
    describe: (change: DataChange) => ReactNode
    onDone: () => void
}) {
    const undo = useMutation({
        mutationFn: (change: DataChange) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.gameDataUndo, {
                method: "POST",
                body: JSON.stringify({
                    change: change.id,
                    version,
                    reason: `Hoàn lại lần sửa ${change.id}`,
                }),
            }),
        onSuccess: onDone,
    })

    function handleUndo(change: DataChange) {
        const question = `Đưa về đúng như trước lần sửa lúc ${formatTime(change.created_at)}? Các lần sửa sau đó cũng bị bỏ.`
        if (window.confirm(question)) undo.mutate(change)
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Lịch sử sửa</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                <Problem error={undo.error} />
                {changes.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Chưa ai sửa mục này từ trang quản trị.
                    </p>
                ) : null}
                <ol className="space-y-3">
                    {changes.map(change => (
                        <li
                            key={change.id}
                            className="flex flex-wrap items-start justify-between gap-3 border-b pb-3 last:border-0"
                        >
                            <div className="min-w-0 space-y-1 text-sm">
                                <p className="font-medium">
                                    {formatTime(change.created_at)},{" "}
                                    {change.actor}
                                </p>
                                {change.reason ? <p>{change.reason}</p> : null}
                                <div className="text-muted-foreground">
                                    {describe(change)}
                                </div>
                            </div>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={undo.isPending}
                                onClick={() => handleUndo(change)}
                            >
                                Về như trước lần này
                            </Button>
                        </li>
                    ))}
                </ol>
            </CardContent>
        </Card>
    )
}
