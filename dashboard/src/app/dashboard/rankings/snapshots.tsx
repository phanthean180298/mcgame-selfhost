"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { BoardTable } from "@/app/dashboard/rankings/board-table"
import { RewardForm } from "@/app/dashboard/rankings/reward-form"
import {
    Field,
    formatNumber,
    formatTime,
    Problem,
} from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    CATEGORIES,
    type Category,
    type RankingSnapshot,
    type SnapshotPlace,
} from "@/lib/rankings"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["rankings", "snapshots"]

function Places({ id }: { id: number }) {
    const places = useQuery({
        queryKey: [...QUERY_KEY, id],
        queryFn: () =>
            fetchAPI<{ rows: SnapshotPlace[] }>(
                DASHBOARD_API_ENDPOINTS.rankingSnapshot(id)
            ),
    })
    return (
        <>
            <Problem error={places.error} />
            {places.isLoading ? <p role="status">Đang tải…</p> : null}
            {places.data ? <BoardTable rows={places.data.rows} /> : null}
        </>
    )
}

function describe(row: RankingSnapshot): string {
    return row.rewarded_at
        ? `${row.rewarded_by} đã trao lúc ${formatTime(row.rewarded_at)}, đã tạo ${formatNumber(row.mails)} thư`
        : "Chưa trao thưởng"
}

export function Snapshots({ category }: { category: Category }) {
    const queryClient = useQueryClient()
    const [note, setNote] = useState("")
    const [open, setOpen] = useState<{
        snapshot: RankingSnapshot
        view: "places" | "reward"
    } | null>(null)
    const list = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () =>
            fetchAPI<{ rows: RankingSnapshot[] }>(
                DASHBOARD_API_ENDPOINTS.rankingSnapshots
            ),
    })
    const take = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.rankingSnapshots, {
                method: "POST",
                body: JSON.stringify({ category, note }),
            }),
        onSuccess: () => {
            setNote("")
            void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
        },
    })
    const rows = list.data?.rows ?? []

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        take.mutate()
    }

    return (
        <section className="space-y-3" aria-labelledby="snapshots">
            <h2 id="snapshots" className="text-lg font-semibold">
                Kết quả đã chụp
            </h2>
            <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={handleSubmit}
            >
                <Field id="snapshot-note" label="Ghi chú">
                    <Input
                        id="snapshot-note"
                        maxLength={100}
                        placeholder="Ví dụ: đua top tháng 1"
                        value={note}
                        onChange={event => setNote(event.target.value)}
                    />
                </Field>
                <Button type="submit" disabled={take.isPending}>
                    {`Chụp bảng ${CATEGORIES[category]}`}
                </Button>
            </form>
            <Problem error={list.error ?? take.error} />
            {list.data && rows.length === 0 ? (
                <p className="text-muted-foreground">Chưa chụp lần nào.</p>
            ) : null}
            <ul className="divide-y">
                {rows.map(row => (
                    <li
                        key={row.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                        <div>
                            <p className="font-medium">
                                {CATEGORIES[row.category]}
                                {row.note ? `, ${row.note}` : ""}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {`${row.taken_by} chụp lúc ${formatTime(row.taken_at)}, ${formatNumber(row.people)} người. ${describe(row)}`}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                onClick={() =>
                                    setOpen({ snapshot: row, view: "places" })
                                }
                            >
                                Xem
                            </Button>
                            {row.rewarded_at ? null : (
                                <Button
                                    onClick={() =>
                                        setOpen({
                                            snapshot: row,
                                            view: "reward",
                                        })
                                    }
                                >
                                    Trao thưởng
                                </Button>
                            )}
                        </div>
                    </li>
                ))}
            </ul>
            <Dialog
                open={open !== null}
                onOpenChange={isOpen => {
                    if (!isOpen) setOpen(null)
                }}
            >
                <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>
                            {open ? CATEGORIES[open.snapshot.category] : ""}
                        </DialogTitle>
                        <DialogDescription>
                            {open
                                ? `Kết quả lúc ${formatTime(open.snapshot.taken_at)}`
                                : ""}
                        </DialogDescription>
                    </DialogHeader>
                    {open?.view === "places" ? (
                        <Places id={open.snapshot.id} />
                    ) : null}
                    {open?.view === "reward" ? (
                        <RewardForm
                            snapshot={open.snapshot}
                            queryKey={QUERY_KEY}
                            onDone={() => setOpen(null)}
                        />
                    ) : null}
                </DialogContent>
            </Dialog>
        </section>
    )
}
