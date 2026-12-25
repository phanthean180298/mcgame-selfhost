"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { BoardTable } from "@/app/dashboard/rankings/board-table"
import { Snapshots } from "@/app/dashboard/rankings/snapshots"
import {
    Field,
    formatTime,
    Problem,
    SELECT_CLASS,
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
    type BoardRow,
    CATEGORIES,
    type Category,
    type HiddenRow,
} from "@/lib/rankings"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["rankings", "board"]

type Board = { rows: BoardRow[]; hidden: HiddenRow[] }

function HideForm({ row, onDone }: { row: BoardRow; onDone: () => void }) {
    const queryClient = useQueryClient()
    const hide = useMutation({
        mutationFn: (reason: string) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.rankingsHidden, {
                method: "POST",
                body: JSON.stringify({
                    character_id: row.character_id,
                    reason,
                }),
            }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
            onDone()
        },
    })

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        hide.mutate(String(form.get("reason") ?? ""))
    }

    return (
        <form className="space-y-4" onSubmit={handleSubmit}>
            <Field id="hide-reason" label="Lý do">
                <Input id="hide-reason" name="reason" required maxLength={300} />
            </Field>
            <Problem error={hide.error} />
            <Button type="submit" disabled={hide.isPending}>
                Ẩn khỏi cả bốn bảng
            </Button>
        </form>
    )
}

function HiddenList({ rows }: { rows: HiddenRow[] }) {
    const queryClient = useQueryClient()
    const show = useMutation({
        mutationFn: (id: number) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.rankingHidden(id), {
                method: "DELETE",
            }),
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })
    if (rows.length === 0) return null
    return (
        <section className="space-y-3" aria-labelledby="hidden-characters">
            <h2 id="hidden-characters" className="text-lg font-semibold">
                Đang bị ẩn
            </h2>
            <Problem error={show.error} />
            <ul className="divide-y">
                {rows.map(row => (
                    <li
                        key={row.character_id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                        <div>
                            <p className="font-medium">{row.name}</p>
                            <p className="text-sm text-muted-foreground">
                                {`${row.reason}. ${row.hidden_by} ẩn lúc ${formatTime(row.hidden_at)}`}
                            </p>
                        </div>
                        <Button
                            variant="outline"
                            disabled={show.isPending}
                            onClick={() => show.mutate(row.character_id)}
                        >
                            Hiện lại
                        </Button>
                    </li>
                ))}
            </ul>
        </section>
    )
}

export default function RankingsPage() {
    const queryClient = useQueryClient()
    const [category, setCategory] = useState<Category>("exp")
    const [chosen, setChosen] = useState<BoardRow | null>(null)
    const board = useQuery({
        queryKey: [...QUERY_KEY, category],
        queryFn: () =>
            fetchAPI<Board>(
                `${DASHBOARD_API_ENDPOINTS.rankings}?category=${category}`
            ),
    })
    const refresh = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.rankingsRefresh, {
                method: "POST",
                body: "{}",
            }),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })

    return (
        <div className="space-y-6">
            <p className="max-w-prose text-sm text-muted-foreground">
                Bảng dưới đây đọc thẳng từ dữ liệu. Bảng người chơi thấy trong
                game tự làm mới mỗi 10 phút, hoặc ngay khi bấm nút.
            </p>
            <div className="flex flex-wrap items-end gap-3">
                <Field id="category" label="Bảng">
                    <select
                        id="category"
                        className={SELECT_CLASS}
                        value={category}
                        onChange={event =>
                            setCategory(event.target.value as Category)
                        }
                    >
                        {Object.entries(CATEGORIES).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                </Field>
                <Button
                    disabled={refresh.isPending}
                    onClick={() => refresh.mutate()}
                >
                    Làm mới bảng trong game
                </Button>
                {refresh.isSuccess ? (
                    <p role="status" className="text-sm">
                        Máy chủ game đã làm mới.
                    </p>
                ) : null}
            </div>
            <Problem error={board.error ?? refresh.error} />
            {board.isLoading ? <p role="status">Đang tải…</p> : null}
            {board.data?.rows.length === 0 ? (
                <p className="text-muted-foreground">Bảng này đang trống.</p>
            ) : null}
            {board.data && board.data.rows.length > 0 ? (
                <BoardTable
                    rows={board.data.rows}
                    action={row => (
                        <Button
                            variant="outline"
                            onClick={() => setChosen(row)}
                        >
                            Ẩn
                        </Button>
                    )}
                />
            ) : null}
            <HiddenList rows={board.data?.hidden ?? []} />
            <Snapshots category={category} />
            <Dialog
                open={chosen !== null}
                onOpenChange={isOpen => {
                    if (!isOpen) setChosen(null)
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{`Ẩn ${chosen?.name ?? ""}`}</DialogTitle>
                        <DialogDescription>
                            Điểm của nhân vật giữ nguyên, chỉ không hiện trên
                            bảng.
                        </DialogDescription>
                    </DialogHeader>
                    {chosen ? (
                        <HideForm row={chosen} onDone={() => setChosen(null)} />
                    ) : null}
                </DialogContent>
            </Dialog>
        </div>
    )
}
