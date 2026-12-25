"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    type Boost,
    dayNumber,
    describePlan,
    type EventRow,
    sessionsOf,
} from "@/lib/events"
import { fetchAPI } from "@/services/api"

import { Boosts } from "./boosts"
import { PlanForm } from "./plan-form"
import { WeekView } from "./week-view"

type Schedule = { events: EventRow[]; boosts: Boost[]; areBossesOn: boolean }

const REFRESH_MS = 30_000

function isRunning(row: EventRow, now: number): boolean {
    return sessionsOf(row, dayNumber(now), 1).some(
        session => session.start <= now && now < session.end
    )
}

function status(row: EventRow, now: number): string {
    if (!row.is_built) return "Chưa làm xong"
    if (row.stopped_at) return "Tắt"
    return isRunning(row, now) ? "Đang diễn ra" : "Bật"
}

export default function EventsPage() {
    const queryClient = useQueryClient()
    const [editing, setEditing] = useState<string | null>(null)
    const { data, error, isLoading, dataUpdatedAt } = useQuery({
        queryKey: ["events"],
        queryFn: () => fetchAPI<Schedule>(DASHBOARD_API_ENDPOINTS.events),
        refetchInterval: REFRESH_MS,
    })
    const now = dataUpdatedAt
    const refresh = () =>
        void queryClient.invalidateQueries({ queryKey: ["events"] })

    const turn = useMutation({
        mutationFn: ({ code, isOn }: { code: string; isOn: boolean }) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.events, {
                method: "PUT",
                body: JSON.stringify({ code, isOn }),
            }),
        onSettled: refresh,
    })
    const turnBosses = useMutation({
        mutationFn: (value: boolean) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.gameConfigTuning, {
                method: "PATCH",
                body: JSON.stringify({
                    key: "schedule_boss_enabled",
                    value,
                    category: "events",
                }),
            }),
        onSettled: refresh,
    })

    function handleTurn(row: EventRow, isOn: boolean) {
        const mustAsk = !isOn && isRunning(row, now)
        const question = `${row.name} đang diễn ra. Tắt bây giờ thì sự kiện kết thúc ngay, người chơi giữ phần thưởng đã có${row.keeps_day ? ", và hôm nay không bật lại được" : ""}. Tắt?`
        if (mustAsk && !window.confirm(question)) return
        turn.mutate({ code: row.code, isOn })
    }

    if (isLoading) return <p role="status">Đang tải…</p>
    if (!data) return <Problem error={error} />
    const edited = data.events.find(row => row.code === editing)

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>7 ngày tới</CardTitle>
                </CardHeader>
                <CardContent>
                    <WeekView rows={data.events} now={now} />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Bật tắt và giờ mở</CardTitle>
                    <p className="text-sm text-muted-foreground">
                        Có hiệu lực ngay, không cần khởi động lại. Sự kiện đang
                        diễn ra chỉ tắt được, không đổi giờ được.
                    </p>
                </CardHeader>
                <CardContent className="space-y-4">
                    <Problem
                        error={turn.error ?? turnBosses.error ?? error}
                    />
                    {edited ? (
                        <PlanForm
                            key={edited.code}
                            row={edited}
                            rows={data.events}
                            now={now}
                            onDone={() => setEditing(null)}
                        />
                    ) : null}
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Bật</TableHead>
                                <TableHead>Sự kiện</TableHead>
                                <TableHead>Giờ mở</TableHead>
                                <TableHead>Tình trạng</TableHead>
                                <TableHead>
                                    <span className="sr-only">Thao tác</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.events.map(row => (
                                <TableRow key={row.code}>
                                    <TableCell>
                                        <Switch
                                            aria-label={`Bật ${row.name}`}
                                            checked={!row.stopped_at}
                                            disabled={
                                                !row.is_built || turn.isPending
                                            }
                                            onCheckedChange={isOn =>
                                                handleTurn(row, isOn)
                                            }
                                        />
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        <span className="font-medium">
                                            {row.name}
                                        </span>
                                        <span className="block text-sm text-muted-foreground">
                                            {row.note}
                                        </span>
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        {describePlan(row)}
                                    </TableCell>
                                    <TableCell>{status(row, now)}</TableCell>
                                    <TableCell>
                                        {row.is_built ? (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={isRunning(row, now)}
                                                onClick={() =>
                                                    setEditing(row.code)
                                                }
                                            >
                                                Sửa giờ
                                            </Button>
                                        ) : null}
                                    </TableCell>
                                </TableRow>
                            ))}
                            <TableRow>
                                <TableCell>
                                    <Switch
                                        aria-label="Bật boss theo lịch"
                                        checked={data.areBossesOn}
                                        disabled={turnBosses.isPending}
                                        onCheckedChange={isOn =>
                                            turnBosses.mutate(isOn)
                                        }
                                    />
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                    <span className="font-medium">
                                        Boss theo lịch
                                    </span>
                                    <span className="block text-sm text-muted-foreground">
                                        Boss trên bản đồ. Tắt thì boss biến mất,
                                        bật lại thì hiện lại
                                    </span>
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                    Hồi lại sau khi bị hạ, theo từng kênh
                                </TableCell>
                                <TableCell>
                                    {data.areBossesOn ? "Bật" : "Tắt"}
                                </TableCell>
                                <TableCell />
                            </TableRow>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Hệ số thưởng hẹn giờ</CardTitle>
                    <p className="text-sm text-muted-foreground">
                        Trong giờ hẹn, hệ số này thay cho mức thường ở Cấu hình
                        game. Hết giờ tự về mức cũ. Chỉ chủ server đổi được.
                    </p>
                </CardHeader>
                <CardContent>
                    <Boosts boosts={data.boosts} now={now} />
                </CardContent>
            </Card>
        </div>
    )
}
