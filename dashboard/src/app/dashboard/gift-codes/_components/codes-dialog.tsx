"use client"

import { Copy } from "lucide-react"

import { formatTime } from "@/components/donate/form-parts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip"
import type {
    GiftCodeCampaignView,
    GiftCodeCodeView,
} from "@/services/gift-code.service"

import { CodeUses } from "./code-uses"

function isGiftCodeRedeemed(code: GiftCodeCodeView): boolean {
    return code.redeemedCount > 0 || Boolean(code.lastRedeemedAt)
}

function getGiftCodeUsageBadge(code: GiftCodeCodeView): {
    label: string
    variant: "outline" | "secondary" | "warning" | "destructive"
} {
    if (code.status !== 1) {
        return { label: "Tắt", variant: "secondary" }
    }

    if (!isGiftCodeRedeemed(code)) {
        return { label: "Chưa dùng", variant: "outline" }
    }

    if (code.maxUses > 0 && code.redeemedCount >= code.maxUses) {
        return { label: "Hết lượt", variant: "destructive" }
    }

    return { label: "Đã dùng", variant: "warning" }
}

/** Used codes first, then by name. */
function sortCodes(codes: GiftCodeCodeView[]): GiftCodeCodeView[] {
    return [...codes].sort(
        (left, right) =>
            Number(isGiftCodeRedeemed(right)) -
                Number(isGiftCodeRedeemed(left)) ||
            left.code.localeCompare(right.code)
    )
}

function countCodes(codes: GiftCodeCodeView[]) {
    const isSpent = (code: GiftCodeCodeView) =>
        code.maxUses > 0 && code.redeemedCount >= code.maxUses
    const live = codes.filter(code => code.status === 1)
    return {
        total: codes.length,
        redeemed: codes.filter(isGiftCodeRedeemed).length,
        available: live.filter(code => !isGiftCodeRedeemed(code)).length,
        exhausted: live.filter(isSpent).length,
        disabled: codes.length - live.length,
    }
}

export function CodesDialog({
    campaign,
    onClose,
    onCopy,
}: {
    campaign: GiftCodeCampaignView | null
    onClose: () => void
    onCopy: (text: string, label: string) => void
}) {
    const codes = sortCodes(campaign?.codes ?? [])
    const stats = countCodes(codes)

    return (
        <Dialog
            open={campaign !== null}
            onOpenChange={isOpen => {
                if (!isOpen) onClose()
            }}
        >
            <DialogContent className="grid h-[85vh] max-h-[85vh] max-w-5xl grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0">
                <DialogHeader className="border-b px-6 py-5">
                    <DialogTitle>Danh sách mã và người đã dùng</DialogTitle>
                    <DialogDescription>
                        {campaign
                            ? `${campaign.name}, ${stats.redeemed}/${stats.total} mã đã được sử dụng`
                            : "Trạng thái từng mã."}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-4 px-6 py-6">
                    <div className="grid gap-3 md:grid-cols-4">
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm">
                                    Tổng mã
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-semibold">
                                    {stats.total}
                                </div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm">
                                    Đã dùng
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-semibold">
                                    {stats.redeemed}
                                </div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm">
                                    Chưa dùng
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-semibold">
                                    {stats.available}
                                </div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm">
                                    Hết lượt / tắt
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-semibold">
                                    {stats.exhausted +
                                        stats.disabled}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <Tabs
                        defaultValue="codes"
                        className="flex min-h-0 flex-col gap-3"
                    >
                        <TabsList className="self-start">
                            <TabsTrigger value="codes">Các mã</TabsTrigger>
                            <TabsTrigger value="uses">
                                Ai đã dùng
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent
                            value="codes"
                            className="min-h-0 space-y-3 overflow-y-auto"
                        >
                    <div className="flex items-center justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                                onCopy(
                                    codes
                                        .map(code => code.code)
                                        .join("\n"),
                                    "toàn bộ mã"
                                )
                            }
                            disabled={codes.length === 0}
                        >
                            <Copy />
                            Chép tất cả mã
                        </Button>
                    </div>

                    <div className="min-h-0 overflow-y-auto rounded-lg border">
                        <Table>
                            <TableHeader className="sticky top-0 z-10 bg-background">
                                <TableRow>
                                    <TableHead>Mã</TableHead>
                                    <TableHead>Trạng thái</TableHead>
                                    <TableHead>Lượt dùng</TableHead>
                                    <TableHead>Dùng gần nhất</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {codes.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={4}
                                            className="py-8 text-center text-sm text-muted-foreground"
                                        >
                                            Đợt này chưa có mã nào.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    codes.map(code => {
                                        const usageBadge =
                                            getGiftCodeUsageBadge(code)
                                        return (
                                            <TableRow key={code.id}>
                                                <TableCell>
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="truncate font-mono text-sm">
                                                            {code.code}
                                                        </span>
                                                        <Tooltip>
                                                            <TooltipTrigger
                                                                asChild
                                                            >
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8 shrink-0"
                                                                    onClick={() =>
                                                                        onCopy(
                                                                            code.code,
                                                                            `mã ${code.code}`
                                                                        )
                                                                    }
                                                                >
                                                                    <Copy />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>
                                                                Chép mã này
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant={
                                                            usageBadge.variant
                                                        }
                                                    >
                                                        {usageBadge.label}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    {code.redeemedCount.toLocaleString(
                                                        "vi-VN"
                                                    )}{" "}
                                                    /{" "}
                                                    {code.maxUses > 0
                                                        ? code.maxUses.toLocaleString(
                                                              "vi-VN"
                                                          )
                                                        : "Không giới hạn"}
                                                </TableCell>
                                                <TableCell>
                                                    {code.lastRedeemedAt
                                                        ? formatTime(
                                                              code.lastRedeemedAt
                                                          )
                                                        : "-"}
                                                </TableCell>
                                            </TableRow>
                                        )
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>
                        </TabsContent>
                        <TabsContent
                            value="uses"
                            className="min-h-0 overflow-y-auto"
                        >
                            {campaign ? (
                                <CodeUses campaign={campaign.id} />
                            ) : null}
                        </TabsContent>
                    </Tabs>
                </div>
            </DialogContent>
        </Dialog>
    )
}
