"use client"

import { useDeferredValue, useState } from "react"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { Field, formatNumber, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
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
import { plainText } from "@/lib/bag-contents"
import { boxItemGameCurrencyName } from "@/lib/box-item-awards"
import {
    EQUIPMENT_TYPE,
    HIDDEN_MARK,
    MARK_LABELS,
    priceText,
    priceWarnings,
    type ShopGood,
    shopName,
    type ShopSummary,
    VIP_SHOP,
} from "@/lib/shop-slots"
import { fetchAPI } from "@/services/api"

import { SlotEditor } from "./slot-editor"

function goodName(good: ShopGood): string {
    const kind = good.type === EQUIPMENT_TYPE ? "Trang bị" : "Vật phẩm"
    return good.name ?? `${kind} ${good.item_id}`
}

function saleState({ state }: ShopGood): string {
    if (state.closed) return "Ngừng bán"
    if (state.st === HIDDEN_MARK) return "Ẩn, vẫn mua được"
    return "Đang bán"
}

export function ShopGoods({ shop }: { shop: number }) {
    const queryClient = useQueryClient()
    const [search, setSearch] = useState("")
    const [openId, setOpenId] = useState<number | null>(null)
    const wanted = useDeferredValue(plainText(search.trim()))
    const goods = useQuery({
        queryKey: ["shop", shop],
        queryFn: () =>
            fetchAPI<{ goods: ShopGood[] }>(
                DASHBOARD_API_ENDPOINTS.shopGoods(shop)
            ),
    })
    const shops = useQuery({
        queryKey: ["shops"],
        queryFn: () =>
            fetchAPI<{ shops: ShopSummary[] }>(DASHBOARD_API_ENDPOINTS.shops),
    })

    async function refresh(slot: number) {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["shop", shop] }),
            queryClient.invalidateQueries({ queryKey: ["shops"] }),
            queryClient.invalidateQueries({ queryKey: ["slot", slot] }),
        ])
    }

    if (goods.isLoading) return <p role="status">Đang tải…</p>
    if (!goods.data) return <Problem error={goods.error} />
    const summary = shops.data?.shops.find(one => one.id === shop)
    const shown = goods.data.goods.filter(
        good =>
            !wanted ||
            String(good.item_id) === wanted ||
            plainText(goodName(good)).includes(wanted)
    )
    const editing = goods.data.goods.find(good => good.id === openId)

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <Link
                    className="text-sm underline-offset-4 hover:underline"
                    href="/dashboard/shops"
                >
                    Tất cả shop
                </Link>
                <h2 className="text-xl font-semibold">
                    {shopName(summary ?? { id: shop, npcs: [] })}
                </h2>
                <p className="max-w-prose text-sm text-muted-foreground">
                    Máy chủ tính giá mới ngay sau khi lưu. Nhưng số giá hiện
                    trong game nằm trong gói của client, nên người chơi vẫn thấy
                    giá cũ cho tới lần đóng gói client kế tiếp.
                </p>
                {shop === VIP_SHOP ? (
                    <p className="max-w-prose text-sm">
                        Shop VIP mỗi lần chọn vài món trong danh sách này, chỉ
                        nhận vàng không khóa và còn giảm thêm theo cấp VIP.
                    </p>
                ) : null}
            </div>

            {editing ? (
                <SlotEditor
                    key={`${editing.id}:${editing.version}`}
                    good={editing}
                    name={goodName(editing)}
                    shop={shop}
                    onSaved={() => refresh(editing.id)}
                    onClose={() => setOpenId(null)}
                />
            ) : null}

            <div className="max-w-md">
                <Field id="good-search" label="Tên hoặc mã vật phẩm">
                    <Input
                        id="good-search"
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                    />
                </Field>
            </div>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Món</TableHead>
                        <TableHead>Giá</TableHead>
                        <TableHead className="text-right">
                            Cửa hàng thu lại (bạc)
                        </TableHead>
                        <TableHead>Nhãn</TableHead>
                        <TableHead>Tình trạng</TableHead>
                        <TableHead>
                            <span className="sr-only">Sửa</span>
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {shown.map(good => (
                        <TableRow
                            key={good.id}
                            data-state={
                                good.id === openId ? "selected" : undefined
                            }
                        >
                            <TableCell>
                                <span className="font-medium">
                                    {goodName(good)}
                                </span>{" "}
                                <span className="text-muted-foreground tabular-nums">
                                    {good.item_id}
                                </span>
                            </TableCell>
                            <TableCell className="tabular-nums">
                                {priceText(
                                    good,
                                    good.state,
                                    boxItemGameCurrencyName
                                )}
                                {priceWarnings(good, good.state).length > 0 ? (
                                    <span className="block text-sm text-destructive">
                                        Thấp hơn giá thu lại
                                    </span>
                                ) : null}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                                {good.resell ? formatNumber(good.resell) : ""}
                            </TableCell>
                            <TableCell>
                                {good.state.st > 0 &&
                                good.state.st !== HIDDEN_MARK
                                    ? MARK_LABELS[good.state.st]
                                    : ""}
                            </TableCell>
                            <TableCell>{saleState(good)}</TableCell>
                            <TableCell className="text-right">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    aria-label={`Sửa ${goodName(good)}`}
                                    onClick={() => {
                                        setOpenId(good.id)
                                        window.scrollTo({ top: 0 })
                                    }}
                                >
                                    Sửa
                                </Button>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            {shown.length === 0 ? <p>Không có món nào khớp.</p> : null}
        </div>
    )
}
