"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { Problem } from "@/components/donate/form-parts"
import { Badge } from "@/components/ui/badge"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { RATE_GROUP, type RewardDefinition } from "@/lib/reward-tables"
import { fetchAPI } from "@/services/api"

type RateTable = {
    id: number
    definition: RewardDefinition
    isEdited: boolean
    numbers?: string
}

/** Chances of the workshops, pets and maps. The server publishes them, and a change counts from the next try. */
export function CodeRates() {
    const { data, error, isLoading, isSuccess } = useQuery({
        queryKey: ["gift-tables"],
        queryFn: () =>
            fetchAPI<{ tables: RateTable[] }>(
                DASHBOARD_API_ENDPOINTS.giftTables
            ),
    })
    const tables = (data?.tables ?? []).filter(
        table => table.definition.group === RATE_GROUP
    )

    return (
        <section className="space-y-4" aria-labelledby="rates-workshop">
            <div className="space-y-1">
                <h2 id="rates-workshop" className="text-lg font-semibold">
                    Cường hóa, chế tạo, pet và các tỉ lệ khác
                </h2>
                <p className="max-w-prose text-sm text-muted-foreground">
                    Bấm vào một dòng để sửa. Số mới dùng ngay từ lần kế tiếp,
                    không cần khởi động lại máy chủ, và dòng nào cũng trả về bản
                    gốc được. Sao tọa kỵ, Thăng Hoa và tỉ lệ gốc của Giác Tỉnh
                    nằm trong bảng dữ liệu game, chưa có trang sửa.
                </p>
            </div>
            <Problem error={error} />
            {isLoading ? <p role="status">Đang tải…</p> : null}
            {isSuccess && tables.length === 0 ? (
                <p role="status">
                    Máy chủ game chưa gửi tỉ lệ nào. Danh sách hiện ra sau khi
                    máy chủ bản mới khởi động.
                </p>
            ) : null}
            <ul className="divide-y border-y">
                {tables.map(({ id, definition, isEdited, numbers }) => (
                    <li key={id}>
                        <Link
                            href={`/dashboard/gifts/table/${id}`}
                            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-2.5 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                        >
                            <span className="font-medium">
                                {definition.title}
                            </span>
                            {isEdited ? <Badge>Đã sửa</Badge> : null}
                            <span className="ml-auto text-sm tabular-nums text-muted-foreground">
                                {numbers}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    )
}
