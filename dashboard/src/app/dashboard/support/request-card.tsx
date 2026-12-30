"use client"

import { type FormEvent, useState } from "react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export type SupportRequest = {
    id: number
    character_id: number
    character_name: string
    kind: "question" | "report"
    message: string
    reported_character_id: number | null
    reported_name: string | null
    status: "open" | "answered"
    answer: string | null
    answered_by: string | null
    created_at: string
    answered_at: string | null
}

const ANSWER_LIMIT = 500

function PlayerLink({ id, name }: { id: number; name: string }) {
    return (
        <Link className="underline" href={`/dashboard/players/${id}`}>
            {name}
        </Link>
    )
}

export function RequestCard({
    isSending,
    onAnswer,
    request,
}: {
    isSending: boolean
    onAnswer: (answer: string) => void
    request: SupportRequest
}) {
    const [answer, setAnswer] = useState("")

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        onAnswer(answer.trim())
    }

    return (
        <article className="space-y-3 border-b py-4 last:border-b-0">
            <p className="text-sm">
                <PlayerLink
                    id={request.character_id}
                    name={request.character_name}
                />{" "}
                {request.kind === "report" && request.reported_character_id ? (
                    <>
                        báo cáo{" "}
                        <PlayerLink
                            id={request.reported_character_id}
                            name={request.reported_name ?? "?"}
                        />
                    </>
                ) : (
                    "asks"
                )}
                <span className="text-muted-foreground">
                    {" · "}
                    {new Date(request.created_at).toLocaleString("vi-VN")}
                </span>
            </p>
            <p className="whitespace-pre-wrap">{request.message}</p>
            {request.status === "answered" ? (
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {request.answered_by}: {request.answer}
                </p>
            ) : (
                <form className="space-y-2" onSubmit={handleSubmit}>
                    <Label htmlFor={`answer-${request.id}`}>
                        Câu trả lời, gửi cho người chơi qua thư
                    </Label>
                    <Textarea
                        id={`answer-${request.id}`}
                        maxLength={ANSWER_LIMIT}
                        required
                        value={answer}
                        onChange={event => setAnswer(event.target.value)}
                    />
                    <Button
                        size="sm"
                        type="submit"
                        disabled={isSending || !answer.trim()}
                    >
                        Gửi trả lời
                    </Button>
                </form>
            )}
        </article>
    )
}
