"use client"

import { useState } from "react"
import { useMutation } from "@tanstack/react-query"

import { Field, Problem } from "@/components/donate/form-parts"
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
    gatheringChanges,
    gatheringProblem,
    type GatheringState,
    KIT_FIELDS,
    KIT_NAMES,
    type KitState,
    percentOf,
    PIECES_OF_A_HARVEST,
    weightOf,
} from "@/lib/gathering"
import { fetchAPI } from "@/services/api"

const STEP = 0.01

export function GatheringEditor({
    state,
    version,
    onSaved,
}: {
    state: GatheringState
    version: number
    onSaved: () => void
}) {
    const [next, setNext] = useState(state)
    const [reason, setReason] = useState("")
    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.gathering, {
                method: "PUT",
                body: JSON.stringify({ state: next, version, reason }),
            }),
        onSuccess: onSaved,
    })
    const changes = gatheringChanges(state, next)
    const problem = gatheringProblem(next)

    const setWeight = (place: number, percent: number) =>
        setNext({
            ...next,
            weights: next.weights.map((weight, index) =>
                index === place ? weightOf(percent) : weight
            ),
        })
    const setKit = (id: string, kit: KitState, patch: Partial<KitState>) =>
        setNext({ ...next, kits: { ...next.kits, [id]: { ...kit, ...patch } } })

    return (
        <div className="space-y-8">
            <section className="space-y-3" aria-labelledby="levels">
                <h2 id="levels" className="text-lg font-semibold">
                    Cấp của nguyên liệu đào được
                </h2>
                <p className="max-w-prose text-sm text-muted-foreground">
                    Áp dụng cho khoáng, gỗ, pha lê, vải, da thú trên bản đồ và
                    khoáng thu hoạch ở trang viên. Mỗi nguyên liệu tự quay cấp
                    riêng. Có hiệu lực ngay sau khi lưu. Tổng sáu ô phải đúng
                    100%.
                </p>
                <Table className="max-w-xl">
                    <TableHeader>
                        <TableRow>
                            <TableHead>Cấp</TableHead>
                            <TableHead>Tỉ lệ (%)</TableHead>
                            <TableHead>
                                Trung bình trong {PIECES_OF_A_HARVEST} nguyên
                                liệu
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {next.weights.map((weight, index) => (
                            <TableRow key={index}>
                                <TableCell>Cấp {index + 1}</TableCell>
                                <TableCell>
                                    <Input
                                        type="number"
                                        min={0}
                                        max={100}
                                        step={STEP}
                                        className="w-28"
                                        aria-label={`Tỉ lệ cấp ${index + 1}`}
                                        defaultValue={percentOf(weight)}
                                        onChange={event =>
                                            setWeight(
                                                index,
                                                Number(event.target.value)
                                            )
                                        }
                                    />
                                </TableCell>
                                <TableCell className="tabular-nums">
                                    {(
                                        (percentOf(weight) *
                                            PIECES_OF_A_HARVEST) /
                                        100
                                    ).toLocaleString("vi-VN")}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </section>

            <section className="space-y-3" aria-labelledby="kits">
                <h2 id="kits" className="text-lg font-semibold">
                    Bộ Đồ Nghề Chuyên Dụng
                </h2>
                <p className="max-w-prose text-sm text-muted-foreground">
                    Dùng cho câu cá, hái thuốc và đào nguyên liệu. Máy chủ tính
                    theo số mới ngay sau khi lưu. Giá và cấp hiện trong game nằm
                    trong gói của client, nên người chơi vẫn thấy số cũ cho tới
                    lần đóng gói client kế tiếp.
                </p>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Bộ</TableHead>
                            {KIT_FIELDS.map(({ key, label }) => (
                                <TableHead key={key}>{label}</TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {Object.entries(next.kits).map(([id, kit]) => (
                            <TableRow key={id}>
                                <TableCell>{KIT_NAMES[id] ?? id}</TableCell>
                                {KIT_FIELDS.map(({ key, label, low, high }) => (
                                    <TableCell key={key}>
                                        <Input
                                            type="number"
                                            min={low}
                                            max={high}
                                            className="w-32"
                                            aria-label={`${label}, bộ ${KIT_NAMES[id] ?? id}`}
                                            defaultValue={kit[key]}
                                            onChange={event =>
                                                setKit(id, kit, {
                                                    [key]: Number(
                                                        event.target.value
                                                    ),
                                                })
                                            }
                                        />
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </section>

            <section className="max-w-xl space-y-3" aria-label="Lưu">
                {changes.length > 0 ? (
                    <ul className="space-y-1 text-sm">
                        {changes.map(line => (
                            <li key={line}>{line}</li>
                        ))}
                    </ul>
                ) : null}
                <Field id="gathering-reason" label="Lý do sửa">
                    <Input
                        id="gathering-reason"
                        maxLength={300}
                        value={reason}
                        onChange={event => setReason(event.target.value)}
                    />
                </Field>
                <Problem error={save.error} />
                {problem ? (
                    <p role="alert" className="text-sm text-destructive">
                        {problem}
                    </p>
                ) : null}
                <Button
                    type="button"
                    disabled={
                        changes.length === 0 ||
                        problem !== null ||
                        save.isPending
                    }
                    onClick={() => save.mutate()}
                >
                    Lưu
                </Button>
            </section>
        </div>
    )
}
