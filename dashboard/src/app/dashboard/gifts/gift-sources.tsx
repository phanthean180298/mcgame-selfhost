"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { Field, Problem } from "@/components/donate/form-parts"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { RATE_GROUP, type RewardDefinition } from "@/lib/reward-tables"
import { fetchAPI } from "@/services/api"

type TableRow = {
    id: number
    definition: RewardDefinition
    rows: number
    isEdited: boolean
}

type Source = {
    href: string
    title: string
    note: string
    isEdited?: boolean
}

/** Rewards that already have a page of their own. */
const OTHER_PAGES: Readonly<Record<string, readonly Source[]>> = {
    "Hằng ngày": [
        {
            href: "/dashboard/daily-signin-rewards",
            title: "Điểm danh",
            note: "Quà theo ngày điểm danh",
        },
    ],
    "Boss và phó bản": [
        {
            href: "/dashboard/boss-loot",
            title: "Đồ rơi của boss",
            note: "Boss sổ tay, boss bản đồ",
        },
        {
            href: "/dashboard/loot",
            title: "Đồ rơi của quái",
            note: "Mọi quái thường",
        },
    ],
    "Thành tựu và ải": [
        {
            href: "/dashboard/coin-milestones",
            title: "Mốc quy đổi coin",
            note: "Quà theo tổng coin đã đổi",
        },
        {
            href: "/dashboard/rankings",
            title: "Thưởng bảng xếp hạng",
            note: "Chụp kết quả rồi trao thưởng",
        },
    ],
    "Túi và shop": [
        {
            href: "/dashboard/box-items",
            title: "Túi quà và box",
            note: "Ruột túi, tỉ lệ, mở thử",
        },
        {
            href: "/dashboard/gathering",
            title: "Đào nguyên liệu",
            note: "Tỉ lệ nguyên liệu cấp 1 đến 6",
        },
        {
            href: "/dashboard/shops",
            title: "Shop",
            note: "Giá và món đang bán",
        },
    ],
}

function grouped(tables: TableRow[], search: string): [string, Source[]][] {
    const groups = new Map<string, Source[]>()
    for (const { id, definition, rows, isEdited } of tables) {
        const source: Source = {
            href: `/dashboard/gifts/table/${id}`,
            title: definition.title,
            note: `${rows} dòng`,
            isEdited,
        }
        groups.set(definition.group, [
            ...(groups.get(definition.group) ?? []),
            source,
        ])
    }
    for (const [group, sources] of Object.entries(OTHER_PAGES)) {
        groups.set(group, [...(groups.get(group) ?? []), ...sources])
    }
    const wanted = search.trim().toLowerCase()
    return [...groups]
        .map(([group, sources]): [string, Source[]] => [
            group,
            sources.filter(source =>
                source.title.toLowerCase().includes(wanted)
            ),
        ])
        .filter(([, sources]) => sources.length > 0)
}

export function GiftSources() {
    const [search, setSearch] = useState("")
    const list = useQuery({
        queryKey: ["gift-tables"],
        queryFn: () =>
            fetchAPI<{ tables: TableRow[] }>(
                DASHBOARD_API_ENDPOINTS.giftTables
            ),
    })
    const tables = (list.data?.tables ?? []).filter(
        table => table.definition.group !== RATE_GROUP
    )

    return (
        <div className="space-y-6">
            <p className="max-w-prose text-muted-foreground">
                Mọi nơi trong game phát quà. Số đã sửa có hiệu lực ngay sau khi
                lưu, và mục nào cũng trả về bản gốc được.
            </p>
            <div className="max-w-sm">
                <Field id="gift-source-search" label="Tìm nguồn quà">
                    <Input
                        id="gift-source-search"
                        value={search}
                        onChange={event => setSearch(event.target.value)}
                    />
                </Field>
            </div>
            <Problem error={list.error} />
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.isSuccess && tables.length === 0 ? (
                <p role="status">
                    Máy chủ game chưa gửi bảng quà nào. Bảng hiện ra sau khi máy
                    chủ bản mới khởi động.
                </p>
            ) : null}
            {grouped(tables, search).map(([group, sources]) => (
                <section key={group} className="space-y-2">
                    <h2 className="text-lg font-semibold">{group}</h2>
                    <ul className="divide-y border-y">
                        {sources.map(source => (
                            <li key={source.href}>
                                <Link
                                    href={source.href}
                                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-2.5 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                    <span className="font-medium">
                                        {source.title}
                                    </span>
                                    {source.isEdited ? (
                                        <Badge>Đã sửa</Badge>
                                    ) : null}
                                    <span className="ml-auto text-sm text-muted-foreground">
                                        {source.note}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    )
}
