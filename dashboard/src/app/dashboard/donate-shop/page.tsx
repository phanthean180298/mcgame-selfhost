"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    formatNumber,
    formatTime,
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
import { fromVietnamInput, type Good, toVietnamInput } from "@/lib/donate"
import { itemKey } from "@/lib/snapshot"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["donate-goods"]

const EMPTY: Good = {
    template_id: 0,
    item_type: 1,
    stack_count: 1,
    is_bound: true,
    price: 0,
    account_limit: 0,
    starts_at: null,
    ends_at: null,
    sort_order: 0,
    is_enabled: false,
}

type Goods = { rows: Good[]; names: Record<string, string> }

function describeTime(good: Good): string {
    const from = good.starts_at ? `từ ${formatTime(good.starts_at)}` : ""
    const until = good.ends_at ? `đến ${formatTime(good.ends_at)}` : ""
    return [from, until].filter(Boolean).join(" ") || "Luôn bán"
}

function GoodForm({ start, onDone }: { start: Good; onDone: () => void }) {
    const queryClient = useQueryClient()
    const [form, setForm] = useState(start)
    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.donateGoods, {
                method: "POST",
                body: JSON.stringify(form),
            }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
            onDone()
        },
    })
    const change = (patch: Partial<Good>) =>
        setForm(current => ({ ...current, ...patch }))

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        save.mutate()
    }

    function timeField(name: "starts_at" | "ends_at", label: string) {
        return (
            <Field id={`good-${name}`} label={label}>
                <Input
                    id={`good-${name}`}
                    type="datetime-local"
                    value={toVietnamInput(form[name])}
                    onChange={event =>
                        change({ [name]: fromVietnamInput(event.target.value) })
                    }
                />
            </Field>
        )
    }

    return (
        <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 sm:grid-cols-3">
                <NumberField
                    id="good-id"
                    label="Mã vật phẩm"
                    value={form.template_id}
                    onChange={template_id => change({ template_id })}
                />
                <ItemTypeField
                    id="good-type"
                    value={form.item_type}
                    onChange={item_type => change({ item_type })}
                />
                <NumberField
                    id="good-count"
                    label="Số lượng mỗi lần mua"
                    value={form.stack_count}
                    onChange={stack_count => change({ stack_count })}
                />
                <NumberField
                    id="good-price"
                    label="Giá (điểm donate)"
                    value={form.price}
                    onChange={price => change({ price })}
                />
                <NumberField
                    id="good-limit"
                    label="Số lần mua mỗi tài khoản, 0 là không giới hạn"
                    value={form.account_limit}
                    onChange={account_limit => change({ account_limit })}
                />
                <NumberField
                    id="good-order"
                    label="Thứ tự"
                    value={form.sort_order}
                    onChange={sort_order => change({ sort_order })}
                />
                {timeField("starts_at", "Bán từ (giờ Việt Nam, có thể trống)")}
                {timeField("ends_at", "Đến (có thể trống)")}
            </div>
            <div className="flex flex-wrap gap-6">
                <CheckField
                    label="Khóa, không giao dịch được"
                    checked={form.is_bound}
                    onChange={is_bound => change({ is_bound })}
                />
                <CheckField
                    label="Đang bán"
                    checked={form.is_enabled}
                    onChange={is_enabled => change({ is_enabled })}
                />
            </div>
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

function GoodTable({
    data,
    onEdit,
}: {
    data: Goods
    onEdit: (good: Good) => void
}) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Vật phẩm</TableHead>
                    <TableHead className="text-right">Giá</TableHead>
                    <TableHead className="text-right">Giới hạn</TableHead>
                    <TableHead>Thời gian bán</TableHead>
                    <TableHead>Tình trạng</TableHead>
                    <TableHead>
                        <span className="sr-only">Thao tác</span>
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {data.rows.map(row => (
                    <TableRow key={row.id}>
                        <TableCell className="whitespace-normal">
                            {formatNumber(row.stack_count)} ×{" "}
                            {data.names[
                                itemKey(row.item_type, row.template_id)
                            ] ?? `mã ${row.template_id}`}
                            {row.is_bound ? " (khóa)" : ""}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {formatNumber(row.price)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {row.account_limit || "Không"}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                            {describeTime(row)}
                        </TableCell>
                        <TableCell>
                            {row.is_enabled ? "Đang bán" : "Tắt"}
                        </TableCell>
                        <TableCell>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onEdit(row)}
                            >
                                Sửa
                            </Button>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

export default function DonateShopPage() {
    const [editing, setEditing] = useState<Good | null>(null)
    const { data, error, isLoading } = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () => fetchAPI<Goods>(DASHBOARD_API_ENDPOINTS.donateGoods),
    })
    return (
        <Card>
            <CardHeader>
                <CardTitle>Vật phẩm bán bằng donate</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                {isLoading ? <p role="status">Đang tải…</p> : null}
                <Problem error={error} />
                {data && data.rows.length === 0 ? (
                    <p className="text-muted-foreground">Chưa bán món nào.</p>
                ) : null}
                {data && data.rows.length > 0 ? (
                    <GoodTable data={data} onEdit={setEditing} />
                ) : null}
                {editing ? (
                    <GoodForm
                        key={editing.id ?? "new"}
                        start={editing}
                        onDone={() => setEditing(null)}
                    />
                ) : (
                    <Button onClick={() => setEditing(EMPTY)}>Thêm món</Button>
                )}
            </CardContent>
        </Card>
    )
}
