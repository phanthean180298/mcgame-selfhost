"use client"

import { Button } from "@/components/ui/button"

export function Pager({
    page,
    size,
    total,
    onChange,
}: {
    page: number
    size: number
    total: number
    onChange: (page: number) => void
}) {
    if (total <= size && page === 0) return null
    return (
        <div className="flex items-center gap-3">
            <Button
                variant="outline"
                disabled={page === 0}
                onClick={() => onChange(page - 1)}
            >
                Trang trước
            </Button>
            <Button
                variant="outline"
                disabled={(page + 1) * size >= total}
                onClick={() => onChange(page + 1)}
            >
                Trang sau
            </Button>
        </div>
    )
}
