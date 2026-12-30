"use client"

import { type FormEvent, useState } from "react"
import Link from "next/link"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { Field, formatNumber, Problem } from "@/components/donate/form-parts"
import { Pager } from "@/components/pager"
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
import {
    CREATURE_ELEMENTS,
    CREATURE_KINDS,
    type CreatureRow,
    levelText,
} from "@/lib/creatures"
import { PAGE_SIZE } from "@/lib/watch"
import { buildQueryString, fetchAPI } from "@/services/api"

const LINK = "underline underline-offset-4"
const SHOWN_MAPS = 3

function Maps({ maps }: { maps: CreatureRow["maps"] }) {
    const rest = maps.length - SHOWN_MAPS
    return (
        <>
            {maps.slice(0, SHOWN_MAPS).map(map => (
                <span key={map.id} className="block">
                    {`${map.name || `Bản đồ ${map.id}`}${map.boss ? " (boss)" : ""}`}
                </span>
            ))}
            {rest > 0 ? (
                <span className="text-muted-foreground">{`và ${rest} nơi nữa`}</span>
            ) : null}
        </>
    )
}

export default function CreaturesPage() {
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(0)
    const list = useQuery({
        queryKey: ["creatures", search, page],
        queryFn: () =>
            fetchAPI<{ rows: CreatureRow[]; total: number }>(
                `${DASHBOARD_API_ENDPOINTS.creatures}?${buildQueryString({ search, page })}`
            ),
        placeholderData: keepPreviousData,
    })
    const rows = list.data?.rows ?? []

    function handleSearch(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setPage(0)
        setSearch(
            String(new FormData(event.currentTarget).get("search") ?? "").trim()
        )
    }

    return (
        <div className="space-y-6">
            <p className="max-w-prose text-sm text-muted-foreground">
                Quái, boss và pet trong dữ liệu game. Trang này chỉ để tra cứu,
                bấm vào số dòng rơi để sửa đồ rơi.
            </p>
            <form className="flex flex-wrap items-end gap-3" onSubmit={handleSearch}>
                <Field id="creature-search" label="Tên hoặc mã">
                    <Input id="creature-search" name="search" maxLength={60} />
                </Field>
                <Button type="submit">Tìm</Button>
            </form>
            <Problem error={list.error} />
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.isSuccess && rows.length === 0 ? (
                <p>Không có quái nào khớp.</p>
            ) : null}
            {rows.length > 0 ? (
                <>
                    <p>{formatNumber(list.data?.total ?? 0)} con.</p>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Mã</TableHead>
                                <TableHead>Tên</TableHead>
                                <TableHead>Cấp</TableHead>
                                <TableHead>Loài</TableHead>
                                <TableHead>Hệ</TableHead>
                                <TableHead>Bắt được</TableHead>
                                <TableHead>Đứng ở</TableHead>
                                <TableHead>Đồ rơi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map(row => (
                                <TableRow key={row.id}>
                                    <TableCell>{row.id}</TableCell>
                                    <TableCell>{row.name}</TableCell>
                                    <TableCell>{levelText(row)}</TableCell>
                                    <TableCell>
                                        {CREATURE_KINDS[row.kind] ?? row.kind}
                                    </TableCell>
                                    <TableCell>
                                        {CREATURE_ELEMENTS[row.element] ?? ""}
                                    </TableCell>
                                    <TableCell>
                                        {row.catchable ? "Có" : ""}
                                    </TableCell>
                                    <TableCell>
                                        <Maps maps={row.maps} />
                                    </TableCell>
                                    <TableCell>
                                        {row.drops > 0 ? (
                                            <Link
                                                className={LINK}
                                                href={`/dashboard/loot/${row.id}`}
                                            >
                                                {`${row.drops} dòng`}
                                            </Link>
                                        ) : null}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </>
            ) : null}
            <Pager
                page={page}
                size={PAGE_SIZE}
                total={list.data?.total ?? 0}
                onChange={setPage}
            />
        </div>
    )
}
