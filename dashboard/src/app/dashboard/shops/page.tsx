"use client"

import { useDeferredValue, useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { Field, formatNumber, Problem } from "@/components/donate/form-parts"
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
import { BIG_SHOPS, shopName, type ShopSummary } from "@/lib/shop-slots"
import { fetchAPI } from "@/services/api"

function ShopTable({ shops }: { shops: ShopSummary[] }) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Mã</TableHead>
                    <TableHead>Shop</TableHead>
                    <TableHead className="text-right">Số món</TableHead>
                    <TableHead className="text-right">Đang ẩn</TableHead>
                    <TableHead className="text-right">Ngừng bán</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {shops.map(shop => (
                    <TableRow key={shop.id}>
                        <TableCell className="tabular-nums">
                            {shop.id}
                        </TableCell>
                        <TableCell className="max-w-xl whitespace-normal">
                            <Link
                                className="font-medium underline-offset-4 hover:underline"
                                href={`/dashboard/shops/${shop.id}`}
                            >
                                {shopName(shop)}
                            </Link>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {formatNumber(shop.goods)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {shop.hidden || ""}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {shop.closed || ""}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

export default function ShopsPage() {
    const [search, setSearch] = useState("")
    const wanted = useDeferredValue(plainText(search.trim()))
    const { data, error, isLoading } = useQuery({
        queryKey: ["shops"],
        queryFn: () =>
            fetchAPI<{ shops: ShopSummary[] }>(DASHBOARD_API_ENDPOINTS.shops),
    })
    if (isLoading) return <p role="status">Đang tải…</p>
    if (!data) return <Problem error={error} />

    const shown = data.shops.filter(
        shop =>
            !wanted ||
            String(shop.id) === wanted ||
            plainText(shopName(shop)).includes(wanted)
    )
    const big = BIG_SHOPS.flatMap(([id]) =>
        shown.filter(shop => shop.id === id)
    )
    const others = shown.filter(shop => !big.includes(shop))

    return (
        <div className="space-y-6">
            <div className="max-w-md">
                <Field id="shop-search" label="Tên shop, tên NPC hoặc mã">
                    <Input
                        id="shop-search"
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                    />
                </Field>
            </div>
            {big.length > 0 ? (
                <section className="space-y-2" aria-label="Shop lớn">
                    <h2 className="text-lg font-semibold">Shop lớn</h2>
                    <ShopTable shops={big} />
                </section>
            ) : null}
            {others.length > 0 ? (
                <section className="space-y-2" aria-label="Shop của NPC">
                    <h2 className="text-lg font-semibold">
                        Shop của NPC và shop khác
                    </h2>
                    <ShopTable shops={others} />
                </section>
            ) : null}
            {shown.length === 0 ? <p>Không có shop nào khớp.</p> : null}
        </div>
    )
}
