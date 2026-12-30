import {
    Backpack,
    Boxes,
    Coins,
    DatabaseBackup,
    History,
    Leaf,
    PawPrint,
    Package,
    Shield,
    Sparkles,
    Swords,
    Target,
    User,
    UsersRound,
    type LucideIcon,
} from "lucide-react"

type PlayerNavCategory =
    | "Chính"
    | "Chiến đấu"
    | "Kinh tế"
    | "Hành trang"
    | "Ngoại hình"
    | "Hệ thống"
    | "Quan hệ"

export type PlayerNavItem = {
    value: string
    label: string
    icon: LucideIcon
    category: PlayerNavCategory
}

export const PLAYER_NAV_ITEMS: PlayerNavItem[] = [
    { value: "overview", label: "Tổng quan", icon: User, category: "Chính" },
    {
        value: "progression",
        label: "Cấp và kinh nghiệm",
        icon: Sparkles,
        category: "Chính",
    },
    {
        value: "attributes",
        label: "Thuộc tính",
        icon: Target,
        category: "Chính",
    },
    {
        value: "combat",
        label: "Chỉ số chiến đấu",
        icon: Swords,
        category: "Chiến đấu",
    },
    { value: "wallet", label: "Tiền", icon: Coins, category: "Kinh tế" },
    {
        value: "history",
        label: "Lịch sử",
        icon: History,
        category: "Kinh tế",
    },
    {
        value: "snapshots",
        label: "Bản lưu",
        icon: DatabaseBackup,
        category: "Chính",
    },
    {
        value: "resources",
        label: "Tài nguyên",
        icon: Backpack,
        category: "Kinh tế",
    },
    {
        value: "items",
        label: "Vật phẩm",
        icon: Package,
        category: "Hành trang",
    },
    {
        value: "pets",
        label: "Pet",
        icon: PawPrint,
        category: "Hành trang",
    },
    {
        value: "dress-panel",
        label: "Tủ thời trang",
        icon: Sparkles,
        category: "Ngoại hình",
    },
    {
        value: "life-skills",
        label: "Kỹ năng sống",
        icon: Leaf,
        category: "Ngoại hình",
    },
    { value: "gm", label: "GM", icon: Shield, category: "Hệ thống" },
    {
        value: "feature-state",
        label: "Tính năng game",
        icon: Boxes,
        category: "Hệ thống",
    },
    {
        value: "relationships",
        label: "Quan Hệ (Relationships)",
        icon: UsersRound,
        category: "Quan hệ",
    },
]

export const PLAYER_NAV_CATEGORIES: PlayerNavCategory[] = [
    ...new Set(PLAYER_NAV_ITEMS.map(item => item.category)),
]
