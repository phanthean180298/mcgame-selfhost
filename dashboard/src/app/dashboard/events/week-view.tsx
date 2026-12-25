"use client"

import {
    allSessions,
    DAY_NAMES,
    dayNumber,
    type EventRow,
    type Session,
    weekday,
} from "@/lib/events"

const DAYS_SHOWN = 7
const DAY_MS = 86_400_000
const ZONE = "Asia/Ho_Chi_Minh"

function clock(time: number): string {
    return new Date(time).toLocaleTimeString("vi-VN", {
        timeZone: ZONE,
        hour: "2-digit",
        minute: "2-digit",
    })
}

function dayLabel(day: number): string {
    const date = new Date(day * DAY_MS).toLocaleDateString("vi-VN", {
        timeZone: "UTC",
        day: "2-digit",
        month: "2-digit",
    })
    return `${DAY_NAMES[weekday(day)]} ${date}`
}

function SessionLine({
    session,
    others,
    now,
}: {
    session: Session
    others: Session[]
    now: number
}) {
    const clashes = others.filter(
        other =>
            other !== session &&
            other.start < session.end &&
            session.start < other.end
    )
    const isOpen = session.start <= now && now < session.end
    const isOver = session.end <= now
    return (
        <li
            className={`border-l-2 pl-2 ${isOpen ? "border-primary font-medium" : "border-border"} ${isOver ? "text-muted-foreground" : ""}`}
        >
            <span className="block text-xs tabular-nums">
                {clock(session.start)}-{clock(session.end)}
                {isOpen ? " · đang mở" : ""}
                {clashes.length > 0 ? (
                    <span
                        title={`Trùng giờ với ${clashes.map(one => one.name).join(", ")}`}
                    >
                        {" "}
                        · trùng giờ
                    </span>
                ) : null}
            </span>
            {session.name}
        </li>
    )
}

export function WeekView({ rows, now }: { rows: EventRow[]; now: number }) {
    const today = dayNumber(now)
    const sessions = allSessions(rows, today, DAYS_SHOWN)
    const next = sessions.filter(session => session.start > now).slice(0, 3)
    return (
        <div className="space-y-4">
            <p>
                <strong>Sắp tới:</strong>{" "}
                {next.length > 0
                    ? next
                          .map(
                              one =>
                                  `${one.name} (${clock(one.start)} ${dayLabel(dayNumber(one.start))})`
                          )
                          .join(", ")
                    : "không có sự kiện nào trong 7 ngày"}
            </p>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
                {Array.from({ length: DAYS_SHOWN }, (_, at) => {
                    const day = today + at
                    const own = sessions.filter(
                        session => dayNumber(session.start) === day
                    )
                    return (
                        <li key={day} className="space-y-2 text-sm">
                            <h3 className="border-b border-border pb-1 font-medium">
                                {at === 0 ? "Hôm nay, " : ""}
                                {dayLabel(day)}
                            </h3>
                            <ul className="space-y-2">
                                {own.map(session => (
                                    <SessionLine
                                        key={`${session.code}-${session.start}`}
                                        session={session}
                                        others={own}
                                        now={now}
                                    />
                                ))}
                            </ul>
                        </li>
                    )
                })}
            </ol>
        </div>
    )
}
