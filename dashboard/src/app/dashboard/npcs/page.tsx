"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { CheckField, Field, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { EventRow } from "@/lib/events"
import {
    describeNpc,
    describeOriginal,
    isShown,
    MAX_NPCS,
    type NpcPlan,
    type NpcRow,
} from "@/lib/npcs"
import { MERCHANTS } from "@/lib/npc-week"
import { fetchAPI } from "@/services/api"

import { MerchantCard } from "./merchant-card"
import { NpcForm } from "./npc-form"

type Settings = { npcs: NpcRow[]; events: EventRow[] }

const REFRESH_MS = 30_000
const MERCHANT_IDS = [...MERCHANTS]
const NEW_PLAN: NpcPlan = {
    mode: "event",
    event_code: null,
    lead_minutes: 30,
    stay_minutes: 0,
    open_minute: 480,
    length_minutes: 60,
    from_date: null,
    until_date: null,
    is_random: false,
    slots: [],
}

function matches(row: NpcRow, text: string): boolean {
    const wanted = text.trim().toLowerCase()
    return (
        !wanted ||
        String(row.npc_id) === wanted ||
        `${row.name} ${row.map_name}`.toLowerCase().includes(wanted)
    )
}

export default function NpcsPage() {
    const [search, setSearch] = useState("")
    const [isShownOnly, setIsShownOnly] = useState(false)
    const [chosen, setChosen] = useState<number[]>([])
    const [editing, setEditing] = useState<number[] | null>(null)
    const [newId, setNewId] = useState("")
    const { data, error, isLoading, dataUpdatedAt } = useQuery({
        queryKey: ["npcs"],
        queryFn: () => fetchAPI<Settings>(DASHBOARD_API_ENDPOINTS.npcs),
        refetchInterval: REFRESH_MS,
    })
    const now = dataUpdatedAt

    if (isLoading) return <p role="status">Đang tải…</p>
    if (!data) return <Problem error={error} />
    const { npcs, events } = data
    const rows = npcs.filter(
        row =>
            matches(row, search) && (!isShownOnly || isShown(row, events, now))
    )
    const first = npcs.find(row => row.npc_id === editing?.[0])
    const title =
        editing?.length === 1
            ? `NPC ${editing[0]}: ${first?.name ?? "thêm vào danh sách"}`
            : `Cài đặt chung cho ${editing?.length ?? 0} NPC`

    function toggle(id: number, isOn: boolean) {
        setChosen(current =>
            isOn ? [...current, id] : current.filter(one => one !== id)
        )
    }

    function scheduleMerchants() {
        setChosen(MERCHANT_IDS)
        setEditing(MERCHANT_IDS)
    }

    function close() {
        setEditing(null)
        setChosen([])
        setNewId("")
    }

    return (
        <div className="space-y-6">
            <MerchantCard
                npcs={npcs}
                events={events}
                onSchedule={scheduleMerchants}
            />
            <Card>
                <CardHeader>
                    <CardTitle>NPC sự kiện</CardTitle>
                    <p className="text-sm text-muted-foreground">
                        Chọn lúc nào NPC đứng trên bản đồ. Có hiệu lực trong vài
                        giây, người đang ở bản đồ đó thấy ngay. NPC đang ẩn
                        không bấm được. Tắt một sự kiện thì NPC của nó cũng ẩn.
                    </p>
                </CardHeader>
                <CardContent className="space-y-4">
                    <Problem error={error} />
                    <div className="flex flex-wrap items-end gap-4">
                        <Field id="npc-search" label="Tìm theo tên, bản đồ, số">
                            <Input
                                id="npc-search"
                                value={search}
                                onChange={typed =>
                                    setSearch(typed.target.value)
                                }
                            />
                        </Field>
                        <Field id="npc-new" label="NPC khác, nhập số">
                            <Input
                                id="npc-new"
                                inputMode="numeric"
                                value={newId}
                                onChange={typed => setNewId(typed.target.value)}
                            />
                        </Field>
                        <Button
                            variant="outline"
                            disabled={!/^[1-9]\d{0,8}$/.test(newId)}
                            onClick={() => setEditing([Number(newId)])}
                        >
                            Cài đặt NPC này
                        </Button>
                        <Button
                            disabled={
                                chosen.length === 0 || chosen.length > MAX_NPCS
                            }
                            onClick={() => setEditing(chosen)}
                        >
                            Cài đặt {chosen.length} NPC đã chọn
                        </Button>
                    </div>
                    <CheckField
                        label="Chỉ xem NPC đang hiện"
                        checked={isShownOnly}
                        onChange={setIsShownOnly}
                    />
                    {editing ? (
                        <NpcForm
                            key={editing.join(",")}
                            ids={editing}
                            title={title}
                            start={
                                first &&
                                editing === MERCHANT_IDS &&
                                first.mode === "off"
                                    ? { ...first, mode: "week" }
                                    : (first ?? NEW_PLAN)
                            }
                            row={editing.length === 1 ? first : undefined}
                            events={events}
                            onDone={close}
                        />
                    ) : null}
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>
                                    <input
                                        type="checkbox"
                                        aria-label="Chọn tất cả NPC trong bảng"
                                        checked={
                                            rows.length > 0 &&
                                            rows.every(row =>
                                                chosen.includes(row.npc_id)
                                            )
                                        }
                                        onChange={event =>
                                            setChosen(
                                                event.target.checked
                                                    ? rows.map(
                                                          row => row.npc_id
                                                      )
                                                    : []
                                            )
                                        }
                                    />
                                </TableHead>
                                <TableHead>NPC</TableHead>
                                <TableHead>Bản đồ</TableHead>
                                <TableHead>Lúc hiện</TableHead>
                                <TableHead>Bây giờ</TableHead>
                                <TableHead>
                                    <span className="sr-only">Thao tác</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map(row => (
                                <TableRow key={row.npc_id}>
                                    <TableCell>
                                        <input
                                            type="checkbox"
                                            aria-label={`Chọn ${row.name} ${row.npc_id}`}
                                            checked={chosen.includes(
                                                row.npc_id
                                            )}
                                            onChange={event =>
                                                toggle(
                                                    row.npc_id,
                                                    event.target.checked
                                                )
                                            }
                                        />
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        <span className="font-medium">
                                            {row.name}
                                        </span>
                                        <span className="block text-sm text-muted-foreground">
                                            Số {row.npc_id}
                                            {row.note ? `. ${row.note}` : ""}
                                        </span>
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        {row.map_name}
                                        <span className="block text-sm text-muted-foreground">
                                            {row.spots.length > 0
                                                ? row.spots.length === 1
                                                    ? row.spots[0].join(", ")
                                                    : `Một trong ${row.spots.length} chỗ đã chọn`
                                                : row.is_random
                                                  ? "Chỗ ngẫu nhiên"
                                                  : `${row.x}, ${row.y}`}
                                        </span>
                                    </TableCell>
                                    <TableCell className="whitespace-normal">
                                        {describeNpc(row, events)}
                                        {row.mode !== "data" && row.original ? (
                                            <span className="block text-sm text-muted-foreground">
                                                Dữ liệu gốc:{" "}
                                                {describeOriginal(row.original)}
                                            </span>
                                        ) : null}
                                    </TableCell>
                                    <TableCell>
                                        {isShown(row, events, now)
                                            ? "Đang hiện"
                                            : "Đang ẩn"}
                                    </TableCell>
                                    <TableCell>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                setEditing([row.npc_id])
                                            }
                                        >
                                            Sửa
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    )
}
