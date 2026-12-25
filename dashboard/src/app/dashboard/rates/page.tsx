"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { Problem } from "@/components/donate/form-parts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { CODE_RATES, RATE_SOURCE_LABELS } from "@/lib/code-rates"
import { gameConfigService } from "@/services/game-config.service"

const MULTIPLIERS = [
    ["exp_multiplier", "Kinh nghiệm"],
    ["drop_multiplier", "Tỉ lệ rơi đồ"],
    ["gold_multiplier", "Tiền rơi"],
] as const

const EDITORS = [
    ["/dashboard/loot", "Đồ rơi của quái", "Từng món của từng quái"],
    ["/dashboard/boss-loot", "Đồ rơi của boss", "Từng món của từng boss"],
    ["/dashboard/box-items", "Túi quà", "Ruột túi và khả năng ra từng món"],
    [
        "/dashboard/events",
        "Lịch sự kiện",
        "Hẹn giờ nhân hệ số, hết giờ tự trả về",
    ],
] as const

export default function RatesPage() {
    const { data, error, isLoading } = useQuery({
        queryKey: ["game-config", "tuning"],
        queryFn: () => gameConfigService.list("tuning"),
    })
    const valueOf = (key: string) =>
        String(data?.find(entry => entry.key === key)?.value ?? 1)

    return (
        <div className="space-y-8">
            <section className="space-y-4" aria-labelledby="rates-edit">
                <h2 id="rates-edit" className="text-lg font-semibold">
                    Sửa được, có hiệu lực ngay
                </h2>
                <Problem error={error} />
                <dl className="flex flex-wrap gap-x-10 gap-y-3">
                    {MULTIPLIERS.map(([key, label]) => (
                        <div key={key}>
                            <dt className="text-sm text-muted-foreground">
                                Hệ số {label.toLowerCase()}
                            </dt>
                            <dd className="text-2xl font-semibold tabular-nums">
                                {isLoading ? "…" : data ? valueOf(key) : "?"}
                            </dd>
                        </div>
                    ))}
                </dl>
                <p className="text-sm">
                    <Link
                        className="underline underline-offset-4"
                        href="/dashboard/game-config"
                    >
                        Sửa hệ số ở Cấu hình game
                    </Link>
                    . Hệ số sửa ở đó không có nút hoàn lại, muốn trả về thì đặt
                    lại 1.
                </p>
                <ul className="grid gap-3 sm:grid-cols-2">
                    {EDITORS.map(([href, title, text]) => (
                        <li key={href}>
                            <Link
                                className="block rounded-lg border p-4 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                                href={href}
                            >
                                <span className="block font-medium">
                                    {title}
                                </span>
                                <span className="block text-sm text-muted-foreground">
                                    {text}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="space-y-4" aria-labelledby="rates-code">
                <div className="space-y-1">
                    <h2 id="rates-code" className="text-lg font-semibold">
                        Còn nằm trong mã máy chủ, chỉ xem
                    </h2>
                    <p className="max-w-prose text-sm text-muted-foreground">
                        Muốn đổi các số này phải sửa mã và khởi động lại máy
                        chủ. Cần sửa được nhóm nào ngay trên trang thì cứ nói
                        tên nhóm đó. Sao tọa kỵ, Thăng Hoa và Giác Tỉnh lấy tỉ
                        lệ từng cấp trong bảng dữ liệu game, cũng chưa có trang
                        sửa.
                    </p>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                    {CODE_RATES.map(group => (
                        <Card key={group.title}>
                            <CardHeader>
                                <CardTitle>{group.title}</CardTitle>
                                <p className="text-sm text-muted-foreground">
                                    {RATE_SOURCE_LABELS[group.source]}
                                    {group.note ? `. ${group.note}` : ""}
                                </p>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Trường hợp</TableHead>
                                            <TableHead>Tỉ lệ</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {group.rates.map(rate => (
                                            <TableRow key={rate.name}>
                                                <TableCell className="whitespace-normal">
                                                    {rate.name}
                                                </TableCell>
                                                <TableCell className="whitespace-normal tabular-nums">
                                                    {rate.value}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </section>
        </div>
    )
}
