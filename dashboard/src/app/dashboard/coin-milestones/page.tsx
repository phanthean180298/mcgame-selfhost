"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    formatNumber,
    ItemTypeField,
    NumberField,
    Problem,
} from "@/components/donate/form-parts"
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
import type { GiftItem, Milestone } from "@/lib/donate"
import { itemKey } from "@/lib/snapshot"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["coin-milestones"]
const MAX_ITEMS = 10

const EMPTY: Milestone = {
    coin_needed: 0,
    name: "",
    money: 0,
    gold: 0,
    items: [],
    is_enabled: false,
}

const EMPTY_ITEM: GiftItem = { id: 0, type: 1, count: 1, bound: true }

type Milestones = { rows: Milestone[]; names: Record<string, string> }

function describeGift(row: Milestone, names: Milestones["names"]): string {
    const parts = [
        row.money > 0 ? `${formatNumber(row.money)} bạc` : "",
        row.gold > 0 ? `${formatNumber(row.gold)} vàng` : "",
        ...row.items.map(
            item =>
                `${formatNumber(item.count)} × ${names[itemKey(item.type, item.id)] ?? `mã ${item.id}`}${item.bound ? " (khóa)" : ""}`
        ),
    ].filter(Boolean)
    return parts.join(", ") || "Chưa có quà"
}

function ItemFields({
    items,
    onChange,
}: {
    items: GiftItem[]
    onChange: (items: GiftItem[]) => void
}) {
    function change(at: number, patch: Partial<GiftItem>) {
        onChange(
            items.map((item, index) =>
                index === at ? { ...item, ...patch } : item
            )
        )
    }
    return (
        <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Vật phẩm</legend>
            {items.map((item, at) => (
                <div key={at} className="grid gap-3 sm:grid-cols-5">
                    <NumberField
                        id={`gift-id-${at}`}
                        label="Mã"
                        value={item.id}
                        onChange={id => change(at, { id })}
                    />
                    <ItemTypeField
                        id={`gift-type-${at}`}
                        value={item.type}
                        onChange={type => change(at, { type })}
                    />
                    <NumberField
                        id={`gift-count-${at}`}
                        label="Số lượng"
                        value={item.count}
                        onChange={count => change(at, { count })}
                    />
                    <CheckField
                        label="Khóa"
                        checked={item.bound}
                        onChange={bound => change(at, { bound })}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        className="self-end"
                        onClick={() =>
                            onChange(items.filter((_, index) => index !== at))
                        }
                    >
                        Bỏ
                    </Button>
                </div>
            ))}
            <Button
                type="button"
                variant="outline"
                disabled={items.length >= MAX_ITEMS}
                onClick={() => onChange([...items, EMPTY_ITEM])}
            >
                Thêm vật phẩm
            </Button>
        </fieldset>
    )
}

function MilestoneForm({
    start,
    onDone,
}: {
    start: Milestone
    onDone: () => void
}) {
    const queryClient = useQueryClient()
    const [form, setForm] = useState(start)
    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.donateMilestones, {
                method: "POST",
                body: JSON.stringify(form),
            }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
            onDone()
        },
    })
    const change = (patch: Partial<Milestone>) =>
        setForm(current => ({ ...current, ...patch }))

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        save.mutate()
    }

    return (
        <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 sm:grid-cols-2">
                <NumberField
                    id="stone-coin"
                    label="Tổng coin đã đổi ra vàng"
                    value={form.coin_needed}
                    onChange={coin_needed => change({ coin_needed })}
                />
                <Field id="stone-name" label="Tên mốc, hiện trong thư">
                    <Input
                        id="stone-name"
                        value={form.name}
                        onChange={event => change({ name: event.target.value })}
                    />
                </Field>
                <NumberField
                    id="stone-money"
                    label="Bạc"
                    value={form.money}
                    onChange={money => change({ money })}
                />
                <NumberField
                    id="stone-gold"
                    label="Vàng"
                    value={form.gold}
                    onChange={gold => change({ gold })}
                />
            </div>
            <ItemFields
                items={form.items}
                onChange={items => change({ items })}
            />
            <CheckField
                label="Bật mốc này"
                checked={form.is_enabled}
                onChange={is_enabled => change({ is_enabled })}
            />
            <Problem error={save.error} />
            <div className="flex gap-2">
                <Button type="submit" disabled={save.isPending}>
                    Lưu
                </Button>
                <Button type="button" variant="outline" onClick={onDone}>
                    Hủy
                </Button>
            </div>
        </form>
    )
}

export default function CoinMilestonesPage() {
    const [editing, setEditing] = useState<Milestone | null>(null)
    const { data, error, isLoading } = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () =>
            fetchAPI<Milestones>(DASHBOARD_API_ENDPOINTS.donateMilestones),
    })
    return (
        <Card>
            <CardHeader>
                <CardTitle>Các mốc</CardTitle>
                <p className="text-sm text-muted-foreground">
                    Mỗi tài khoản nhận mỗi mốc một lần. Quà gửi qua thư tới nhân
                    vật đang chơi lúc bấm nhận. Sửa quà không đổi quà của người
                    đã nhận.
                </p>
            </CardHeader>
            <CardContent className="space-y-6">
                {isLoading ? <p role="status">Đang tải…</p> : null}
                <Problem error={error} />
                {data && data.rows.length === 0 ? (
                    <p className="text-muted-foreground">Chưa có mốc nào.</p>
                ) : null}
                {data && data.rows.length > 0 ? (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="text-right">
                                    Coin đã đổi
                                </TableHead>
                                <TableHead>Tên</TableHead>
                                <TableHead>Quà</TableHead>
                                <TableHead>Tình trạng</TableHead>
                                <TableHead>
                                    <span className="sr-only">Thao tác</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.rows.map(row => (
                                <TableRow key={row.id}>
                                    <TableCell className="text-right tabular-nums">
                                        {formatNumber(row.coin_needed)}
                                    </TableCell>
                                    <TableCell>{row.name}</TableCell>
                                    <TableCell className="whitespace-normal">
                                        {describeGift(row, data.names)}
                                    </TableCell>
                                    <TableCell>
                                        {row.is_enabled ? "Bật" : "Tắt"}
                                    </TableCell>
                                    <TableCell>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setEditing(row)}
                                        >
                                            Sửa
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                ) : null}
                {editing ? (
                    <MilestoneForm
                        key={editing.id ?? "new"}
                        start={editing}
                        onDone={() => setEditing(null)}
                    />
                ) : (
                    <Button onClick={() => setEditing(EMPTY)}>Thêm mốc</Button>
                )}
            </CardContent>
        </Card>
    )
}
