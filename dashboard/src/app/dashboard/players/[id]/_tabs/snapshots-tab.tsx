"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import {
    type NamedDifference,
    SnapshotDifferenceView,
} from "../_components/snapshot-difference"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { usePlayerAction } from "@/hooks/use-player-detail"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { COPY_KINDS } from "@/lib/snapshot"
import { fetchAPI } from "@/services/api"

type Copy = { id: number; kind: string; taken_at: string }

function formatTime(value: string): string {
    return new Date(value).toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
    })
}

function CopyDetail({ playerId, copyId }: { playerId: number; copyId: number }) {
    const queryClient = useQueryClient()
    const action = usePlayerAction(playerId)
    const { data, isLoading, error } = useQuery({
        queryKey: ["player-snapshot", playerId, copyId],
        queryFn: () =>
            fetchAPI<NamedDifference>(
                DASHBOARD_API_ENDPOINTS.playerSnapshot(playerId, copyId)
            ),
    })

    function refresh() {
        for (const key of ["player-snapshot", "player-snapshots"]) {
            void queryClient.invalidateQueries({ queryKey: [key, playerId] })
        }
    }

    if (isLoading) return <p role="status">Đang so sánh…</p>
    if (error || !data) {
        return (
            <p role="alert" className="text-destructive">
                {error?.message ?? "Không so sánh được."}
            </p>
        )
    }
    return (
        <SnapshotDifferenceView
            difference={data}
            busy={action.isPending}
            onRestoreItem={itemId =>
                action.mutate(
                    {
                        action: "restore_snapshot_item",
                        payload: { snapshotId: copyId, itemId },
                    },
                    { onSuccess: refresh }
                )
            }
            onRestoreAll={() =>
                action.mutate(
                    {
                        action: "restore_snapshot",
                        payload: { snapshotId: copyId },
                    },
                    { onSuccess: refresh }
                )
            }
        />
    )
}

/** Copies of one character, what changed since each, and going back. */
export function SnapshotsTab({ playerId }: { playerId: number }) {
    const [copyId, setCopyId] = useState<number | null>(null)
    const { data, isLoading, error } = useQuery({
        queryKey: ["player-snapshots", playerId],
        queryFn: () =>
            fetchAPI<{ copies: Copy[] }>(
                DASHBOARD_API_ENDPOINTS.playerSnapshots(playerId)
            ),
    })
    const copies = data?.copies ?? []

    return (
        <Card>
            <CardHeader>
                <CardTitle>Bản lưu của nhân vật</CardTitle>
                <p className="text-sm text-muted-foreground">
                    Chụp mỗi 2 giờ nếu nhân vật có thay đổi. Xóa khi hết ngày
                    hôm sau.
                </p>
            </CardHeader>
            <CardContent className="space-y-6">
                {isLoading ? <p role="status">Đang tải…</p> : null}
                {error ? (
                    <p role="alert" className="text-destructive">
                        {error.message}
                    </p>
                ) : null}
                {data && copies.length === 0 ? (
                    <p className="text-muted-foreground">
                        Chưa có bản lưu nào trong hôm nay và hôm qua.
                    </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                    {copies.map(copy => (
                        <Button
                            key={copy.id}
                            size="sm"
                            variant={copy.id === copyId ? "default" : "outline"}
                            aria-pressed={copy.id === copyId}
                            onClick={() => setCopyId(copy.id)}
                        >
                            {formatTime(copy.taken_at)} ·{" "}
                            {COPY_KINDS[copy.kind] ?? copy.kind}
                        </Button>
                    ))}
                </div>
                {copyId ? (
                    <CopyDetail
                        key={copyId}
                        playerId={playerId}
                        copyId={copyId}
                    />
                ) : null}
            </CardContent>
        </Card>
    )
}
