"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
    Calendar,
    Copy,
    Gift,
    Pencil,
    Plus,
    RefreshCcw,
    Ticket,
    Trash2,
    Users,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import { SELECT_CLASS } from "@/components/donate/form-parts"
import { DatePicker } from "@/components/ui/date-picker"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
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
import { Textarea } from "@/components/ui/textarea"
import {
    GiftCodeCampaignCreatePayload,
    GiftCodeCampaignView,
    giftCodeService,
} from "@/services/gift-code.service"
import {
    MAX_RANDOM_CODE_LENGTH,
    MIN_RANDOM_CODE_LENGTH,
} from "@/lib/gift-code-format"
import { CodesDialog } from "./_components/codes-dialog"
import { GiftSetField } from "./_components/gift-set-field"
import { GiftCodeRewardBuilder } from "./_components/gift-code-reward-builder"
import {
    LIMIT_LABELS,
    type GiftCodeFormState,
    type GiftCodeRewardDraft,
    type GiftCodeRewardType,
    buildRewardInputFromDraft,
    createDefaultGiftCodeForm,
    createRewardDraft,
    mapCampaignToForm,
    parseCodesInput,
    parseInteger,
    summarizeRewardDraft,
} from "./_lib/rewards"

const giftCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

function createRandomBytes(length: number): Uint8Array {
    const bytes = new Uint8Array(length)
    if (
        typeof globalThis.crypto !== "undefined" &&
        typeof globalThis.crypto.getRandomValues === "function"
    ) {
        globalThis.crypto.getRandomValues(bytes)
        return bytes
    }

    for (let index = 0; index < length; index += 1) {
        bytes[index] = Math.floor(Math.random() * 256)
    }
    return bytes
}

function generateLocalGiftCode(prefix: string, randomLength: number): string {
    const safeLength = randomLength > 0 ? randomLength : 8
    const bytes = createRandomBytes(safeLength)
    let code = prefix
    for (const value of bytes) {
        code += giftCodeAlphabet[value % giftCodeAlphabet.length]
    }
    return code
}

function toRFC3339FromDate(date: Date | undefined, endOfDay: boolean): string {
    if (!date) return ""
    const converted = new Date(date)
    if (Number.isNaN(converted.getTime())) return ""

    if (endOfDay) {
        converted.setHours(23, 59, 59, 999)
    } else {
        converted.setHours(0, 0, 0, 0)
    }
    return converted.toISOString()
}

function formatDate(value: string): string {
    if (!value) return "-"
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return value
    return parsed.toLocaleString("vi-VN")
}

function isCampaignActive(
    campaign: GiftCodeCampaignView,
    nowTs: number
): boolean {
    if (campaign.status !== 1) return false

    const startTs = campaign.startsAt
        ? new Date(campaign.startsAt).getTime()
        : Number.NEGATIVE_INFINITY
    const endTs = campaign.endsAt
        ? new Date(campaign.endsAt).getTime()
        : Number.POSITIVE_INFINITY
    const timeWindowActive = nowTs >= startTs && nowTs <= endTs
    const usageActive =
        campaign.maxTotalUses <= 0 ||
        campaign.redeemedCount < campaign.maxTotalUses

    return timeWindowActive && usageActive
}

function isCampaignExpiredOrExhausted(
    campaign: GiftCodeCampaignView,
    nowTs: number
): boolean {
    const endedByTime = campaign.endsAt
        ? new Date(campaign.endsAt).getTime() < nowTs
        : false
    const endedByUsage =
        campaign.maxTotalUses > 0 &&
        campaign.redeemedCount >= campaign.maxTotalUses
    return endedByTime || endedByUsage
}

function isCampaignEndedOrExhausted(
    campaign: GiftCodeCampaignView,
    nowTs: number
): boolean {
    if (campaign.status !== 1) return true
    return isCampaignExpiredOrExhausted(campaign, nowTs)
}

async function copyTextToClipboard(value: string): Promise<void> {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
        return
    }

    throw new Error("Clipboard API không khả dụng")
}

function getRewardValidationMessage(
    reward: GiftCodeRewardDraft
): string | null {
    if (reward.type === "item") {
        if (parseInteger(reward.itemId, 0) <= 0)
            return "Chọn vật phẩm cho phần thưởng."
        if (parseInteger(reward.count, 0) <= 0)
            return "Số lượng vật phẩm phải từ 1."
        return null
    }

    if (parseInteger(reward.amount, 0) <= 0) {
        return "Số bạc hoặc vàng phải từ 1."
    }

    return null
}

export default function GiftCodesPage() {
    const [campaigns, setCampaigns] = useState<GiftCodeCampaignView[]>([])
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [creating, setCreating] = useState(false)
    const [error, setError] = useState("")
    const [formError, setFormError] = useState("")
    const [form, setForm] = useState<GiftCodeFormState>(() =>
        createDefaultGiftCodeForm()
    )
    const [createDialogOpen, setCreateDialogOpen] = useState(false)
    const [isEditMode, setIsEditMode] = useState(false)
    const [editingCampaignId, setEditingCampaignId] = useState<number | null>(
        null
    )
    const [togglingCampaignId, setTogglingCampaignId] = useState<number | null>(
        null
    )
    const [deletingCampaignId, setDeletingCampaignId] = useState<number | null>(
        null
    )
    const [codesDialogCampaign, setCodesDialogCampaign] =
        useState<GiftCodeCampaignView | null>(null)

    const actionsDisabled = loading || refreshing || creating

    const loadCampaigns = useCallback(async (showToast = false) => {
        setError("")
        setRefreshing(true)
        try {
            const items = await giftCodeService.listCampaigns(50)
            setCampaigns(items)
            if (showToast) {
                toast.success(`Đã tải ${items.length} đợt mã quà`)
            }
        } catch (loadError) {
            const message =
                loadError instanceof Error
                    ? loadError.message
                    : "Không tải được danh sách mã quà"
            setError(message)
            if (showToast) {
                toast.error(message)
            }
        } finally {
            setRefreshing(false)
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadCampaigns(false)
    }, [loadCampaigns])

    const summaryText = useMemo(() => {
        if (loading) return "Đang tải mã quà…"
        if (refreshing) return "Đang làm mới danh sách..."
        return `Đã tải ${campaigns.length} đợt mã.`
    }, [campaigns.length, loading, refreshing])

    const stats = useMemo(() => {
        const nowTs = Date.now()
        return {
            total: campaigns.length,
            active: campaigns.filter(campaign =>
                isCampaignActive(campaign, nowTs)
            ).length,
            redeemedTotal: campaigns.reduce(
                (sum, campaign) => sum + campaign.redeemedCount,
                0
            ),
            endedOrExhausted: campaigns.filter(campaign =>
                isCampaignEndedOrExhausted(campaign, nowTs)
            ).length,
        }
    }, [campaigns])

    const rewardPreviewJSON = useMemo(() => {
        try {
            return JSON.stringify(
                form.rewards.map(buildRewardInputFromDraft),
                null,
                2
            )
        } catch {
            return "[]"
        }
    }, [form.rewards])

    const totalCodesInForm = useMemo(
        () => parseCodesInput(form.codesText).length,
        [form.codesText]
    )

    const handleResetForm = useCallback(() => {
        setForm(createDefaultGiftCodeForm())
        setFormError("")
    }, [])

    const handleCopyText = useCallback(
        async (value: string, successLabel: string) => {
            const trimmed = value.trim()
            if (!trimmed) {
                toast.error("Không có gì để chép.")
                return
            }

            try {
                await copyTextToClipboard(trimmed)
                toast.success(`Đã chép ${successLabel}.`)
            } catch {
                toast.error("Không chép được.")
            }
        },
        []
    )

    const updateFormField = useCallback(
        <K extends keyof GiftCodeFormState>(
            field: K,
            value: GiftCodeFormState[K]
        ) => {
            setForm(prev => ({ ...prev, [field]: value }))
        },
        []
    )

    const addReward = useCallback((type: GiftCodeRewardType) => {
        setForm(prev => ({
            ...prev,
            rewards: [...prev.rewards, createRewardDraft(type)],
        }))
    }, [])

    const updateReward = useCallback(
        (rewardId: string, patch: Partial<GiftCodeRewardDraft>) => {
            setForm(prev => ({
                ...prev,
                rewards: prev.rewards.map(reward =>
                    reward.id === rewardId ? { ...reward, ...patch } : reward
                ),
            }))
        },
        []
    )

    const changeRewardType = useCallback(
        (rewardId: string, type: GiftCodeRewardType) => {
            setForm(prev => ({
                ...prev,
                rewards: prev.rewards.map(reward =>
                    reward.id === rewardId
                        ? { ...createRewardDraft(type), id: reward.id }
                        : reward
                ),
            }))
        },
        []
    )

    const removeReward = useCallback((rewardId: string) => {
        setForm(prev => {
            if (prev.rewards.length <= 1) return prev
            return {
                ...prev,
                rewards: prev.rewards.filter(reward => reward.id !== rewardId),
            }
        })
    }, [])

    const buildPayloadFromForm = (): GiftCodeCampaignCreatePayload | null => {
        setFormError("")
        setError("")

        if (form.rewards.length === 0) {
            setFormError("Cần ít nhất một phần quà.")
            return null
        }

        for (const reward of form.rewards) {
            const validationMessage = getRewardValidationMessage(reward)
            if (validationMessage) {
                setFormError(validationMessage)
                return null
            }
        }

        const generateCount = parseInteger(form.generateCount, 0)
        const explicitCodes = parseCodesInput(form.codesText)
        const payload: GiftCodeCampaignCreatePayload = {
            campaignKey: form.campaignKey.trim(),
            name: form.name.trim(),
            description: form.description.trim(),
            startsAt: toRFC3339FromDate(form.startsAtDate, false),
            endsAt: toRFC3339FromDate(form.endsAtDate, true),
            maxTotalUses: parseInteger(form.maxTotalUses, 0),
            maxUsesPerPlayer: parseInteger(form.maxUsesPerPlayer, 1),
            limitBy: form.limitBy,
            codeMaxUses: parseInteger(form.codeMaxUses, 1),
            codes: explicitCodes,
            rewards: form.rewards.map(buildRewardInputFromDraft),
        }

        if (generateCount > 0 && explicitCodes.length === 0) {
            payload.generate = {
                prefix: form.generatePrefix.trim(),
                count: generateCount,
                length: parseInteger(form.generateLength, 8),
            }
        }

        return payload
    }

    const handleCreateCampaign = async () => {
        const payload = buildPayloadFromForm()
        if (!payload) return

        setCreating(true)
        try {
            const created = await giftCodeService.createCampaign(payload)
            toast.success(`Đã tạo đợt mã: ${created.name}`)
            handleResetForm()
            setCreateDialogOpen(false)
            await loadCampaigns(false)
        } catch (createError) {
            const message =
                createError instanceof Error
                    ? createError.message
                    : "Không tạo được đợt mã"
            setFormError(message)
            toast.error(message)
        } finally {
            setCreating(false)
        }
    }

    const handleUpdateCampaign = async () => {
        if (!editingCampaignId) {
            setFormError("Đợt mã này không sửa được.")
            return
        }

        const payload = buildPayloadFromForm()
        if (!payload) return

        setCreating(true)
        try {
            const updated = await giftCodeService.updateCampaign(
                editingCampaignId,
                payload
            )
            setCampaigns(prev =>
                prev.map(item => (item.id === updated.id ? updated : item))
            )
            toast.success(`Đã lưu đợt mã: ${updated.name}`)
            setCreateDialogOpen(false)
            setIsEditMode(false)
            setEditingCampaignId(null)
            handleResetForm()
        } catch (updateError) {
            const message =
                updateError instanceof Error
                    ? updateError.message
                    : "Không cập nhật được đợt mã"
            setFormError(message)
            toast.error(message)
        } finally {
            setCreating(false)
        }
    }

    const handleOpenCreateDialog = () => {
        setIsEditMode(false)
        setEditingCampaignId(null)
        handleResetForm()
        setCreateDialogOpen(true)
    }

    const handleOpenEditDialog = (campaign: GiftCodeCampaignView) => {
        setIsEditMode(true)
        setEditingCampaignId(campaign.id)
        setFormError("")
        setForm(mapCampaignToForm(campaign))
        setCreateDialogOpen(true)
    }

    const handleAutoGenerateCodes = () => {
        setFormError("")

        const count = parseInteger(form.generateCount, 0)
        const randomLength = parseInteger(form.generateLength, 8)
        const prefix = form.generatePrefix.trim().toUpperCase()

        if (count <= 0 || count > 500) {
            setFormError("Số mã tạo tự động phải từ 1 đến 500.")
            return
        }
        if (
            randomLength < MIN_RANDOM_CODE_LENGTH ||
            randomLength > MAX_RANDOM_CODE_LENGTH
        ) {
            setFormError(
                `Phần ngẫu nhiên phải dài từ ${MIN_RANDOM_CODE_LENGTH} đến ${MAX_RANDOM_CODE_LENGTH} ký tự.`
            )
            return
        }
        if (prefix.length + randomLength > 64) {
            setFormError(
                "Phần đầu và phần ngẫu nhiên cộng lại dài nhất 64 ký tự."
            )
            return
        }

        const generated = new Set<string>()
        while (generated.size < count) {
            generated.add(generateLocalGiftCode(prefix, randomLength))
        }

        setForm(prev => ({
            ...prev,
            codesText: Array.from(generated).join("\n"),
            generateCount: "",
        }))
        toast.success(`Đã tạo ${count} mã vào ô danh sách.`)
    }

    const handleToggleCampaignStatus = async (
        campaign: GiftCodeCampaignView,
        active: boolean
    ) => {
        setError("")
        setTogglingCampaignId(campaign.id)
        try {
            const updated = await giftCodeService.toggleCampaignStatus(
                campaign.id,
                active
            )
            setCampaigns(prev =>
                prev.map(item => (item.id === updated.id ? updated : item))
            )
            toast.success(
                `${updated.name}: ${updated.status === 1 ? "đã bật" : "đã tắt"}`
            )
        } catch (toggleError) {
            const message =
                toggleError instanceof Error
                    ? toggleError.message
                    : "Không cập nhật được trạng thái đợt mã"
            setError(message)
            toast.error(message)
        } finally {
            setTogglingCampaignId(null)
        }
    }

    const handleDeleteCampaign = async (campaign: GiftCodeCampaignView) => {
        const confirmed = globalThis.confirm(
            `Xóa đợt mã "${campaign.name}" (${campaign.campaignKey})?`
        )
        if (!confirmed) return

        setError("")
        setDeletingCampaignId(campaign.id)
        try {
            await giftCodeService.deleteCampaign(campaign.id)
            setCampaigns(prev => prev.filter(item => item.id !== campaign.id))
            toast.success(`Đã xóa đợt mã: ${campaign.name}`)
        } catch (deleteError) {
            const message =
                deleteError instanceof Error
                    ? deleteError.message
                    : "Không xóa được đợt mã"
            setError(message)
            toast.error(message)
        } finally {
            setDeletingCampaignId(null)
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="flex items-center justify-end gap-2">
                <Button
                    variant="outline"
                    onClick={() => void loadCampaigns(true)}
                    disabled={actionsDisabled}
                >
                    <RefreshCcw className="mr-2 h-4 w-4" />
                    Làm mới
                </Button>

                <Dialog
                    open={createDialogOpen}
                    onOpenChange={open => {
                        setCreateDialogOpen(open)
                        if (!open) {
                            setFormError("")
                        }
                    }}
                >
                    <DialogTrigger asChild>
                        <Button
                            disabled={actionsDisabled}
                            onClick={handleOpenCreateDialog}
                        >
                            <Plus className="mr-2 h-4 w-4" />
                            Tạo mã quà mới
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="grid h-[92vh] max-h-[92vh] max-w-6xl grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0">
                        <DialogHeader className="border-b px-6 py-5">
                            <DialogTitle>
                                {isEditMode
                                    ? "Sửa đợt mã"
                                    : "Tạo đợt mã"}
                            </DialogTitle>
                            <DialogDescription>
                                Điền thông tin, danh sách mã và quà ở ba thẻ, rồi
                                lưu.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="grid min-h-0 lg:grid-cols-[320px_minmax(0,1fr)]">
                            <aside className="min-h-0 overflow-y-auto border-r bg-muted/20 px-6 py-6">
                                <div className="flex flex-col gap-4">
                                    <Card>
                                        <CardHeader className="pb-3">
                                            <CardTitle className="text-xl">
                                                Tóm tắt
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="flex flex-col gap-4">
                                            <div>
                                                <div className="text-lg font-semibold">
                                                    {form.name.trim() ||
                                                        "Đợt mã mới"}
                                                </div>
                                                <div className="mt-1 font-mono text-xs text-muted-foreground">
                                                    {form.campaignKey.trim() ||
                                                        "Khóa tự sinh nếu để trống"}
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap gap-2">
                                                <Badge variant="outline">
                                                    {form.rewards.length} món
                                                </Badge>
                                                <Badge variant="outline">
                                                    {totalCodesInForm} mã
                                                </Badge>
                                            </div>

                                            <Separator />

                                            <div className="grid gap-3 text-sm">
                                                <div className="flex items-center justify-between gap-3">
                                                    <span className="text-muted-foreground">
                                                        Bắt đầu
                                                    </span>
                                                    <span className="text-right">
                                                        {form.startsAtDate
                                                            ? formatDate(
                                                                  form.startsAtDate.toISOString()
                                                              )
                                                            : "Không giới hạn"}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between gap-3">
                                                    <span className="text-muted-foreground">
                                                        Kết thúc
                                                    </span>
                                                    <span className="text-right">
                                                        {form.endsAtDate
                                                            ? formatDate(
                                                                  form.endsAtDate.toISOString()
                                                              )
                                                            : "Không giới hạn"}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between gap-3">
                                                    <span className="text-muted-foreground">
                                                        Tổng lượt dùng
                                                    </span>
                                                    <span>
                                                        {form.maxTotalUses ||
                                                            "0"}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between gap-3">
                                                    <span className="text-muted-foreground">
                                                        {`Mỗi ${LIMIT_LABELS[form.limitBy]}`}
                                                    </span>
                                                    <span>
                                                        {form.maxUsesPerPlayer ||
                                                            "1"}
                                                    </span>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <Card>
                                        <CardHeader className="pb-3">
                                            <CardTitle className="text-lg">
                                                Quà đã chọn
                                            </CardTitle>
                                            <CardDescription>
                                                Kiểm tra nhanh trước khi lưu.
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="flex flex-col gap-3">
                                            {form.rewards.map(reward => (
                                                <div
                                                    key={reward.id}
                                                    className="rounded-lg border bg-background px-3 py-2 text-sm"
                                                >
                                                    {summarizeRewardDraft(
                                                        reward
                                                    )}
                                                </div>
                                            ))}
                                        </CardContent>
                                    </Card>
                                </div>
                            </aside>

                            <div className="min-h-0 overflow-y-auto px-6 py-6">
                                <Tabs
                                    defaultValue="info"
                                    className="flex flex-col gap-4"
                                >
                                    <TabsList className="grid w-full grid-cols-3">
                                        <TabsTrigger value="info">
                                            Thông tin đợt mã
                                        </TabsTrigger>
                                        <TabsTrigger value="codes">
                                            Mã quà
                                        </TabsTrigger>
                                        <TabsTrigger value="rewards">
                                            Phần thưởng
                                        </TabsTrigger>
                                    </TabsList>

                                    <TabsContent
                                        value="info"
                                        className="mt-0 flex flex-col gap-4"
                                    >
                                        <Card>
                                            <CardHeader>
                                                <CardTitle>
                                                    Thông tin cơ bản
                                                </CardTitle>
                                                <CardDescription>
                                                    Đặt tên, mô tả và khoảng
                                                    thời gian áp dụng.
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="grid gap-4 md:grid-cols-2">
                                                <div className="flex flex-col gap-2">
                                                    <Label>Khóa của đợt mã</Label>
                                                    <Input
                                                        placeholder="Để trống để tự sinh từ tên đợt mã"
                                                        value={form.campaignKey}
                                                        onChange={event =>
                                                            updateFormField(
                                                                "campaignKey",
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        disabled={
                                                            actionsDisabled
                                                        }
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-2">
                                                    <Label>Tên đợt mã</Label>
                                                    <Input
                                                        placeholder="Ví dụ: Newbie Pack Tháng 3"
                                                        value={form.name}
                                                        onChange={event =>
                                                            updateFormField(
                                                                "name",
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        disabled={
                                                            actionsDisabled
                                                        }
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-2">
                                                    <Label>Ngày bắt đầu</Label>
                                                    <DatePicker
                                                        value={
                                                            form.startsAtDate
                                                        }
                                                        onChange={date =>
                                                            updateFormField(
                                                                "startsAtDate",
                                                                date
                                                            )
                                                        }
                                                        placeholder="Chọn ngày bắt đầu"
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-2">
                                                    <Label>Ngày kết thúc</Label>
                                                    <DatePicker
                                                        value={form.endsAtDate}
                                                        onChange={date =>
                                                            updateFormField(
                                                                "endsAtDate",
                                                                date
                                                            )
                                                        }
                                                        placeholder="Chọn ngày kết thúc"
                                                    />
                                                </div>
                                                <div className="md:col-span-2 flex flex-col gap-2">
                                                    <Label>Mô tả</Label>
                                                    <Textarea
                                                        rows={4}
                                                        placeholder="Ghi chú nhanh cho đợt mã này"
                                                        value={form.description}
                                                        onChange={event =>
                                                            updateFormField(
                                                                "description",
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        disabled={
                                                            actionsDisabled
                                                        }
                                                    />
                                                </div>
                                            </CardContent>
                                        </Card>

                                        <Card>
                                            <CardHeader>
                                                <CardTitle>
                                                    Giới hạn sử dụng
                                                </CardTitle>
                                                <CardDescription>
                                                    Điều chỉnh tổng lượt dùng và
                                                    số lần mỗi người chơi được
                                                    redeem.
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="grid gap-4 md:grid-cols-2">
                                                <div className="flex flex-col gap-2">
                                                    <Label>
                                                        Tổng lượt dùng
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        value={
                                                            form.maxTotalUses
                                                        }
                                                        onChange={event =>
                                                            updateFormField(
                                                                "maxTotalUses",
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        disabled={
                                                            actionsDisabled
                                                        }
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-2">
                                                    <Label htmlFor="code-limit-by">
                                                        Tính lượt theo
                                                    </Label>
                                                    <select
                                                        id="code-limit-by"
                                                        className={SELECT_CLASS}
                                                        value={form.limitBy}
                                                        disabled={
                                                            actionsDisabled
                                                        }
                                                        onChange={event =>
                                                            updateFormField(
                                                                "limitBy",
                                                                event.target
                                                                    .value ===
                                                                    "character"
                                                                    ? "character"
                                                                    : "account"
                                                            )
                                                        }
                                                    >
                                                        <option value="account">
                                                            Tài khoản
                                                        </option>
                                                        <option value="character">
                                                            Nhân vật
                                                        </option>
                                                    </select>
                                                </div>
                                                <div className="flex flex-col gap-2">
                                                    <Label>
                                                        {`Lượt mỗi ${LIMIT_LABELS[form.limitBy]}`}
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        value={
                                                            form.maxUsesPerPlayer
                                                        }
                                                        onChange={event =>
                                                            updateFormField(
                                                                "maxUsesPerPlayer",
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        disabled={
                                                            actionsDisabled
                                                        }
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-2">
                                                    <Label>Lượt mỗi mã</Label>
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        value={form.codeMaxUses}
                                                        onChange={event =>
                                                            updateFormField(
                                                                "codeMaxUses",
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        disabled={
                                                            actionsDisabled
                                                        }
                                                    />
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </TabsContent>

                                    <TabsContent
                                        value="codes"
                                        className="mt-0 flex flex-col gap-4"
                                    >
                                        <Card>
                                            <CardHeader>
                                                <CardTitle>
                                                    Danh sách mã
                                                </CardTitle>
                                                <CardDescription>
                                                    Dán mã có sẵn hoặc tạo tự động.
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
                                                <div className="flex flex-col gap-2">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <Label>
                                                            Danh sách mã
                                                        </Label>
                                                        <Tooltip>
                                                            <TooltipTrigger
                                                                asChild
                                                            >
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="icon"
                                                                    className="size-8"
                                                                    onClick={() =>
                                                                        void handleCopyText(
                                                                            form.codesText,
                                                                            "danh sách mã"
                                                                        )
                                                                    }
                                                                    disabled={
                                                                        actionsDisabled ||
                                                                        !form.codesText.trim()
                                                                    }
                                                                >
                                                                    <Copy />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>
                                                                Copy toàn bộ
                                                                danh sách mã
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    </div>
                                                    <Textarea
                                                        rows={14}
                                                        placeholder="Mỗi mã một dòng, hoặc để trống rồi tạo tự động."
                                                        value={form.codesText}
                                                        onChange={event =>
                                                            updateFormField(
                                                                "codesText",
                                                                event.target
                                                                    .value
                                                            )
                                                        }
                                                        disabled={
                                                            actionsDisabled
                                                        }
                                                    />
                                                    <p className="text-xs text-muted-foreground">
                                                        Hiện có{" "}
                                                        {totalCodesInForm} mã
                                                        trong ô nhập.
                                                    </p>
                                                </div>

                                                <Card className="border-dashed">
                                                    <CardContent className="flex h-full flex-col gap-4 p-6">
                                                        <div className="flex flex-col gap-2">
                                                            <Label>
                                                                Phần đầu của mã
                                                            </Label>
                                                            <Input
                                                                placeholder="Ví dụ: S1NEW"
                                                                value={
                                                                    form.generatePrefix
                                                                }
                                                                onChange={event =>
                                                                    updateFormField(
                                                                        "generatePrefix",
                                                                        event
                                                                            .target
                                                                            .value
                                                                    )
                                                                }
                                                                disabled={
                                                                    actionsDisabled
                                                                }
                                                            />
                                                        </div>
                                                        <div className="grid gap-4 md:grid-cols-2">
                                                            <div className="flex flex-col gap-2">
                                                                <Label>
                                                                    Số lượng
                                                                    generate
                                                                </Label>
                                                                <Input
                                                                    type="number"
                                                                    min={1}
                                                                    max={500}
                                                                    value={
                                                                        form.generateCount
                                                                    }
                                                                    onChange={event =>
                                                                        updateFormField(
                                                                            "generateCount",
                                                                            event
                                                                                .target
                                                                                .value
                                                                        )
                                                                    }
                                                                    disabled={
                                                                        actionsDisabled
                                                                    }
                                                                />
                                                            </div>
                                                            <div className="flex flex-col gap-2">
                                                                <Label>
                                                                    Độ dài
                                                                    random
                                                                </Label>
                                                                <Input
                                                                    type="number"
                                                                    min={4}
                                                                    max={64}
                                                                    value={
                                                                        form.generateLength
                                                                    }
                                                                    onChange={event =>
                                                                        updateFormField(
                                                                            "generateLength",
                                                                            event
                                                                                .target
                                                                                .value
                                                                        )
                                                                    }
                                                                    disabled={
                                                                        actionsDisabled
                                                                    }
                                                                />
                                                            </div>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            onClick={
                                                                handleAutoGenerateCodes
                                                            }
                                                            disabled={
                                                                actionsDisabled
                                                            }
                                                        >
                                                            <Ticket className="mr-2 h-4 w-4" />
                                                            Tạo tự động vào danh sách
                                                        </Button>
                                                    </CardContent>
                                                </Card>
                                            </CardContent>
                                        </Card>
                                    </TabsContent>

                                    <TabsContent
                                        value="rewards"
                                        className="mt-0 flex flex-col gap-4"
                                    >
                                        <GiftSetField
                                            disabled={actionsDisabled}
                                            onAdd={drafts =>
                                                setForm(prev => ({
                                                    ...prev,
                                                    rewards: [...prev.rewards, ...drafts],
                                                }))
                                            }
                                        />
                                        <GiftCodeRewardBuilder
                                            rewards={form.rewards}
                                            disabled={actionsDisabled}
                                            onAddReward={addReward}
                                            onRewardChange={updateReward}
                                            onRewardTypeChange={
                                                changeRewardType
                                            }
                                            onRemoveReward={removeReward}
                                        />

                                        <Card>
                                            <CardHeader>
                                                <CardTitle>
                                                    Payload xem trước
                                                </CardTitle>
                                                <CardDescription>
                                                    Giữ lại để bạn kiểm tra
                                                    nhanh dữ liệu sẽ gửi xuống
                                                    API.
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent>
                                                <Textarea
                                                    rows={10}
                                                    value={rewardPreviewJSON}
                                                    readOnly
                                                    className="font-mono text-xs"
                                                />
                                            </CardContent>
                                        </Card>
                                    </TabsContent>
                                </Tabs>

                                {formError ? (
                                    <div className="mt-4 text-sm text-destructive">
                                        {formError}
                                    </div>
                                ) : null}
                            </div>
                        </div>

                        <div className="flex shrink-0 items-center justify-between border-t bg-background px-6 py-4">
                            <p className="text-sm text-muted-foreground">
                                {isEditMode
                                    ? "Đang sửa một đợt mã có sẵn."
                                    : "Bấm Tạo đợt mã là mã dùng được ngay."}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    onClick={handleResetForm}
                                    disabled={actionsDisabled}
                                >
                                    Làm lại từ đầu
                                </Button>
                                <Button
                                    onClick={() =>
                                        void (isEditMode
                                            ? handleUpdateCampaign()
                                            : handleCreateCampaign())
                                    }
                                    disabled={actionsDisabled}
                                >
                                    {creating
                                        ? isEditMode
                                            ? "Đang cập nhật..."
                                            : "Đang tạo..."
                                        : isEditMode
                                          ? "Lưu thay đổi"
                                          : "Tạo đợt mã"}
                                </Button>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid gap-4 md:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Tổng đợt mã
                        </CardTitle>
                        <Gift className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.total}</div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Đang hoạt động
                        </CardTitle>
                        <Gift className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.active}</div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Tổng lượt dùng
                        </CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {stats.redeemedTotal.toLocaleString("vi-VN")}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            Đã hết lượt / hết hạn
                        </CardTitle>
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {stats.endedOrExhausted}
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Các đợt mã</CardTitle>
                    <CardDescription>{summaryText}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {error ? (
                        <div className="text-sm text-destructive">{error}</div>
                    ) : null}

                    {campaigns.length === 0 ? (
                        <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                            Chưa có đợt mã nào.
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Đợt mã</TableHead>
                                    <TableHead>Trạng thái</TableHead>
                                    <TableHead>Bật / tắt</TableHead>
                                    <TableHead>Lượt dùng</TableHead>
                                    <TableHead>Mã</TableHead>
                                    <TableHead>Quà</TableHead>
                                    <TableHead>Thời gian</TableHead>
                                    <TableHead>Cập nhật</TableHead>
                                    <TableHead>Thao tác</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {campaigns.map(campaign => {
                                    const nowTs = Date.now()
                                    const active = isCampaignActive(
                                        campaign,
                                        nowTs
                                    )
                                    const endedOrExhausted =
                                        isCampaignExpiredOrExhausted(
                                            campaign,
                                            nowTs
                                        )
                                    const cannotDeleteRedeemed =
                                        campaign.redeemedCount > 0
                                    const statusVariant:
                                        | "success"
                                        | "secondary" = active
                                        ? "success"
                                        : "secondary"
                                    const codes = Array.isArray(campaign.codes)
                                        ? campaign.codes
                                        : []
                                    const rewards = Array.isArray(
                                        campaign.rewards
                                    )
                                        ? campaign.rewards
                                        : []

                                    return (
                                        <TableRow key={campaign.id}>
                                            <TableCell>
                                                <div className="space-y-1">
                                                    <div className="font-medium">
                                                        {campaign.name}
                                                    </div>
                                                    <div className="font-mono text-xs text-muted-foreground">
                                                        {campaign.campaignKey}
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={statusVariant}>
                                                    {active
                                                        ? "Hoạt động"
                                                        : "Không hoạt động"}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Switch
                                                        checked={
                                                            campaign.status ===
                                                            1
                                                        }
                                                        onCheckedChange={checked =>
                                                            void handleToggleCampaignStatus(
                                                                campaign,
                                                                checked
                                                            )
                                                        }
                                                        disabled={
                                                            actionsDisabled ||
                                                            togglingCampaignId !==
                                                                null ||
                                                            deletingCampaignId !==
                                                                null ||
                                                            endedOrExhausted
                                                        }
                                                    />
                                                    <span className="text-xs text-muted-foreground">
                                                        {campaign.status === 1
                                                            ? "Bật"
                                                            : "Tắt"}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {campaign.redeemedCount.toLocaleString(
                                                    "vi-VN"
                                                )}{" "}
                                                /{" "}
                                                {campaign.maxTotalUses > 0
                                                    ? campaign.maxTotalUses.toLocaleString(
                                                          "vi-VN"
                                                      )
                                                    : "Không giới hạn"}
                                                <span className="block text-xs text-muted-foreground">
                                                    {`${campaign.maxUsesPerPlayer} lượt mỗi ${LIMIT_LABELS[campaign.limitBy]}`}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <div className="space-y-1">
                                                    <div>
                                                        {codes.length} mã
                                                    </div>
                                                    {codes.length > 0 ? (
                                                        <Button
                                                            type="button"
                                                            variant="link"
                                                            size="sm"
                                                            className="h-auto px-0 text-xs"
                                                            onClick={() =>
                                                                setCodesDialogCampaign(
                                                                    campaign
                                                                )
                                                            }
                                                        >
                                                            Xem danh sách mã
                                                        </Button>
                                                    ) : null}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="space-y-1">
                                                    <div>
                                                        {rewards.length} món
                                                    </div>
                                                    <div className="max-w-[220px] truncate text-xs text-muted-foreground">
                                                        {rewards.length > 0
                                                            ? rewards[0]
                                                                  .description
                                                            : "-"}
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="space-y-1 text-xs">
                                                    <div>
                                                        Bắt đầu:{" "}
                                                        {formatDate(
                                                            campaign.startsAt
                                                        )}
                                                    </div>
                                                    <div>
                                                        Kết thúc:{" "}
                                                        {formatDate(
                                                            campaign.endsAt
                                                        )}
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {formatDate(campaign.updatedAt)}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        disabled={
                                                            actionsDisabled ||
                                                            deletingCampaignId !==
                                                                null
                                                        }
                                                        onClick={() =>
                                                            handleOpenEditDialog(
                                                                campaign
                                                            )
                                                        }
                                                    >
                                                        <Pencil className="mr-2 h-3 w-3" />
                                                        Sửa
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="destructive"
                                                        size="sm"
                                                        disabled={
                                                            actionsDisabled ||
                                                            deletingCampaignId !==
                                                                null ||
                                                            cannotDeleteRedeemed
                                                        }
                                                        onClick={() =>
                                                            void handleDeleteCampaign(
                                                                campaign
                                                            )
                                                        }
                                                        title={
                                                            cannotDeleteRedeemed
                                                                ? "Đã có người dùng mã nên không xóa được"
                                                                : "Xóa đợt mã"
                                                        }
                                                    >
                                                        <Trash2 className="mr-2 h-3 w-3" />
                                                        {deletingCampaignId ===
                                                        campaign.id
                                                            ? "Đang xóa..."
                                                            : "Xóa"}
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>

            <CodesDialog
                key={codesDialogCampaign?.id}
                campaign={codesDialogCampaign}
                onClose={() => setCodesDialogCampaign(null)}
                onCopy={(text, label) => void handleCopyText(text, label)}
            />
        </div>
    )
}
