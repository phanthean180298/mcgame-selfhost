"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { Field, formatTime, Problem } from "@/components/donate/form-parts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    type AlertRow,
    type AlertStatus,
    describeEvidence,
    KIND_LABELS,
    MAX_NOTE,
    STATUS_LABELS,
} from "@/lib/watch"
import { fetchAPI } from "@/services/api"

function Decision({ id }: { id: number }) {
    const queryClient = useQueryClient()
    const [note, setNote] = useState("")
    const decide = useMutation({
        mutationFn: (status: AlertStatus) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.alert(id), {
                method: "POST",
                body: JSON.stringify({ status, note }),
            }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts"] }),
    })
    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-end gap-3">
                <Field id={`note-${id}`} label="Ghi chú">
                    <Input
                        id={`note-${id}`}
                        value={note}
                        maxLength={MAX_NOTE}
                        onChange={event => setNote(event.target.value)}
                    />
                </Field>
                <Button
                    disabled={decide.isPending}
                    onClick={() => decide.mutate("handled")}
                >
                    Đã xử lý
                </Button>
                <Button
                    variant="outline"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate("ignored")}
                >
                    Bỏ qua
                </Button>
            </div>
            <Problem error={decide.error} />
        </div>
    )
}

export function AlertCard({ row }: { row: AlertRow }) {
    return (
        <li className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-medium">{KIND_LABELS[row.kind]}</h3>
                {row.address ? (
                    <span className="font-mono text-sm">{row.address}</span>
                ) : (
                    <Badge variant="outline">{row.score} điểm</Badge>
                )}
                <Badge variant={row.status === "new" ? "default" : "secondary"}>
                    {STATUS_LABELS[row.status]}
                </Badge>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-sm">
                {describeEvidence(row.kind, row.evidence).map(line => (
                    <li key={line}>{line}</li>
                ))}
            </ul>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {row.people.map(person => (
                    <li key={person.account}>
                        {person.account}
                        {person.id ? (
                            <>
                                {": "}
                                <Link
                                    className="underline underline-offset-4"
                                    href={`/dashboard/players/${person.id}`}
                                >
                                    {person.name}
                                </Link>
                            </>
                        ) : null}
                    </li>
                ))}
            </ul>
            <p className="text-sm text-muted-foreground">
                Thấy lần đầu {formatTime(row.created_at)}, lần cuối{" "}
                {formatTime(row.last_seen)}. Đã gửi {row.mails} thư.
                {row.decided_at
                    ? ` ${row.decided_by} quyết định lúc ${formatTime(row.decided_at)}${row.note ? `: ${row.note}` : ""}.`
                    : ""}
            </p>
            {row.status === "new" ? <Decision id={row.id} /> : null}
        </li>
    )
}
