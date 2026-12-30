/** Pages of the dashboard. The menu and the page titles both come from here. No imports, so tests can load it. */

export type NavItem = {
    title: string
    description: string
    href: string
}

export type NavGroup = {
    title: string
    items: readonly NavItem[]
}

export const NAV_GROUPS: readonly NavGroup[] = [
    {
        title: "Người chơi",
        items: [
            {
                title: "Danh sách người chơi",
                description: "Tìm, xem và chỉnh nhân vật",
                href: "/dashboard/players",
            },
            {
                title: "Tài khoản",
                description:
                    "Nhân vật, IP, cảnh báo, donate, thư và lần bị khóa của một tài khoản",
                href: "/dashboard/accounts",
            },
            {
                title: "Bảng xếp hạng",
                description:
                    "Xem bảng, ẩn nhân vật, chụp kết quả và trao thưởng",
                href: "/dashboard/rankings",
            },
            {
                title: "Hỗ trợ",
                description: "Trả lời câu hỏi và báo cáo của người chơi",
                href: "/dashboard/support",
            },
        ],
    },
    {
        title: "Quà",
        items: [
            {
                title: "Mọi nguồn quà",
                description:
                    "Quà của sự kiện, boss, ước nguyện, xủ quẻ và các bộ quà từ nguồn online",
                href: "/dashboard/gifts",
            },
            {
                title: "Gửi quà và thư",
                description:
                    "Gửi cho một, vài hoặc mọi nhân vật, xem nhật ký và thu hồi",
                href: "/dashboard/mail",
            },
            {
                title: "Mã quà",
                description: "Tạo mã, đặt hạn, giới hạn lượt và xem ai đã dùng",
                href: "/dashboard/gift-codes",
            },
        ],
    },
    {
        title: "An ninh",
        items: [
            {
                title: "Cảnh báo",
                description:
                    "Nghi dùng công cụ, nhiều tài khoản cùng IP, và thư nhắc nhở",
                href: "/dashboard/alerts",
            },
            {
                title: "IP và clone",
                description:
                    "Tài khoản chung IP, dồn đồ về một nơi, giao dịch và thư giữa các tài khoản",
                href: "/dashboard/addresses",
            },
        ],
    },
    {
        title: "Sự kiện",
        items: [
            {
                title: "Lịch sự kiện",
                description:
                    "Bật tắt, đổi giờ sự kiện và hẹn giờ hệ số thưởng. Có hiệu lực ngay",
                href: "/dashboard/events",
            },
            {
                title: "NPC sự kiện",
                description:
                    "Chọn lúc nào NPC hiện trên bản đồ: theo sự kiện, theo giờ, theo ngày",
                href: "/dashboard/npcs",
            },
            {
                title: "Nút sự kiện",
                description:
                    "Ẩn hiện nút sự kiện trong game. Ẩn nút chưa chặn sự kiện ở server",
                href: "/dashboard/activities",
            },
            {
                title: "Quà điểm danh",
                description: "Phần thưởng điểm danh theo ngày",
                href: "/dashboard/daily-signin-rewards",
            },
        ],
    },
    {
        title: "Nội dung",
        items: [
            {
                title: "Thông báo game",
                description: "Gửi ngay, hẹn giờ hoặc lặp lại cho cả server",
                href: "/dashboard/announcements",
            },
            {
                title: "Nội dung trang chủ",
                description:
                    "Tin tức, sự kiện, hướng dẫn, ảnh đầu trang và liên kết tải",
                href: "/dashboard/site-posts",
            },
        ],
    },
    {
        title: "Donate",
        items: [
            {
                title: "Thêm donate",
                description: "Cộng donate và coin cho tài khoản, đảo phiếu sai",
                href: "/dashboard/donate",
            },
            {
                title: "Quà mốc quy đổi",
                description: "Quà theo tổng coin đã đổi ra vàng",
                href: "/dashboard/coin-milestones",
            },
            {
                title: "Shop donate",
                description: "Vật phẩm bán bằng điểm donate",
                href: "/dashboard/donate-shop",
            },
            {
                title: "Báo cáo donate",
                description: "Tổng theo ngày, số dư và đối chiếu sổ",
                href: "/dashboard/donate-report",
            },
        ],
    },
    {
        title: "Vật phẩm",
        items: [
            {
                title: "Vật phẩm",
                description: "Tra cứu, sửa và gửi vật phẩm",
                href: "/dashboard/items",
            },
            {
                title: "Túi quà",
                description: "Ruột túi, tỉ lệ thật, mở thử và hoàn lại",
                href: "/dashboard/box-items",
            },
            {
                title: "Shop",
                description: "Giá, loại tiền, ẩn hiện và ngừng bán từng món",
                href: "/dashboard/shops",
            },
            {
                title: "Quái vật",
                description: "Tra cứu quái và boss",
                href: "/dashboard/creatures",
            },
            {
                title: "Vật phẩm trên bản đồ",
                description: "Vị trí vật phẩm nhặt được trên bản đồ",
                href: "/dashboard/scene-items",
            },
        ],
    },
    {
        title: "Tỉ lệ",
        items: [
            {
                title: "Tổng quan tỉ lệ",
                description:
                    "Hệ số đang chạy và mọi tỉ lệ, sửa xong có hiệu lực ngay",
                href: "/dashboard/rates",
            },
            {
                title: "Đồ rơi của quái",
                description: "Tỉ lệ và số lượng đồ rơi của quái",
                href: "/dashboard/loot",
            },
            {
                title: "Đồ rơi của boss",
                description: "Tỉ lệ và số lượng đồ rơi của boss",
                href: "/dashboard/boss-loot",
            },
            {
                title: "Đào nguyên liệu",
                description:
                    "Tỉ lệ ra nguyên liệu cấp 1 đến cấp 6 và chỉ số Bộ Đồ Nghề Chuyên Dụng",
                href: "/dashboard/gathering",
            },
        ],
    },
    {
        title: "Hệ thống",
        items: [
            {
                title: "Kênh và bảo trì",
                description: "Các kênh chơi và chế độ bảo trì",
                href: "/dashboard",
            },
            {
                title: "Cấu hình game",
                description: "Hệ số, công tắc tính năng và giới hạn",
                href: "/dashboard/game-config",
            },
            {
                title: "Báo cáo kinh tế",
                description:
                    "Tiền sinh ra và tiêu đi trong ngày, ai nhận nhiều bất thường",
                href: "/dashboard/economy",
            },
            {
                title: "Sao lưu",
                description:
                    "Tình trạng bản sao lưu cả server và từng nhân vật",
                href: "/dashboard/backup",
            },
            {
                title: "Nhật ký quản trị",
                description: "Ai đã thay đổi gì trên trang quản trị",
                href: "/dashboard/gm-log",
            },
        ],
    },
]

const HOME = "/dashboard"

export function isNavItemActive(pathname: string, href: string): boolean {
    if (pathname === href) return true
    if (href === HOME) return pathname.startsWith(`${HOME}/lines/`)
    return pathname.startsWith(`${href}/`)
}

export function findNavItem(pathname: string): NavItem | undefined {
    return NAV_GROUPS.flatMap(group => group.items).find(item =>
        isNavItemActive(pathname, item.href)
    )
}
