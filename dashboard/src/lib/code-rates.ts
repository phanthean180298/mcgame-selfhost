/** Chances still written in the Go code, to read only. A test compares every snippet with the code. No imports, so tests can load it. */

export type RateSource = "original" | "estimate"
export type CodeRate = { name: string; value: string; snippet: string }
export type CodeRateGroup = {
    title: string
    file: string
    source: RateSource
    note?: string
    rates: readonly CodeRate[]
}

export const RATE_SOURCE_LABELS: Record<RateSource, string> = {
    original: "Theo bản gốc",
    estimate: "Số ước lượng",
}

export const CODE_RATES: readonly CodeRateGroup[] = [
    {
        title: "Cường hóa sao trang bị",
        file: "internal/application/item/refine.go",
        source: "original",
        note: "Đủ 5 viên đá thì được đúng tỉ lệ này, ít đá hơn thì giảm theo số viên. Từ sao 8 trở lên, thất bại về 0.",
        rates: [
            {
                name: "Lên sao 1 đến 10",
                value: "100, 100, 90, 80, 70, 60, 50, 30, 30, 30%",
                snippet: "{100, 100, 100, 90, 80, 70, 60, 50, 30, 30, 30}",
            },
            {
                name: "Khi có buff may mắn",
                value: "100, 100, 100, 100, 95, 80, 70, 45, 45, 45%",
                snippet: "{100, 100, 100, 100, 100, 95, 80, 70, 45, 45, 45}",
            },
        ],
    },
    {
        title: "Tiền tố khi tinh luyện trang bị",
        file: "internal/application/item/refine.go",
        source: "estimate",
        rates: [
            {
                name: "Bốn tiền tố đầu và tiền tố cao nhất",
                value: "mỗi loại 22%, cao nhất 12%",
                snippet: "{22, 22, 22, 22, 12}",
            },
        ],
    },
    {
        title: "Chế tạo trang bị",
        file: "internal/presentation/rtmp/handlers/item/craft_rates.go",
        source: "original",
        note: "Tính theo nguyên liệu cấp thấp nhất đã bỏ vào.",
        rates: [
            {
                name: "Nguyên liệu cấp 2",
                value: "xanh lá 100%",
                snippet: "craftPreviewRates{100, 0, 0, 0}",
            },
            {
                name: "Nguyên liệu cấp 3",
                value: "xanh dương 100%",
                snippet: "craftPreviewRates{0, 100, 0, 0}",
            },
            {
                name: "Nguyên liệu cấp 4",
                value: "tím 100%",
                snippet: "craftPreviewRates{0, 0, 100, 0}",
            },
            {
                name: "Nguyên liệu cấp 5",
                value: "tím 95%, cam 5%",
                snippet: "craftPreviewRates{0, 0, 95, 5}",
            },
            {
                name: "Nguyên liệu cấp 6",
                value: "cam 100%",
                snippet: "craftPreviewRates{0, 0, 0, 100}",
            },
        ],
    },
    {
        title: "Ghép nguyên liệu và bảo thạch",
        file: "internal/presentation/rtmp/handlers/item/compose.go",
        source: "original",
        rates: [
            {
                name: "Mỗi viên bỏ vào",
                value: "20%, đủ 5 viên là chắc chắn",
                snippet: "composeRate          = 20.0",
            },
            {
                name: "Mỗi nguyên liệu tím",
                value: "6%, cộng thêm theo quyền VIP",
                snippet: "composePurpleRate    = 6.0",
            },
        ],
    },
    {
        title: "Cánh",
        file: "internal/application/item/wing.go",
        source: "original",
        note: "Mỗi cánh khác loại bỏ vào trừ 5%.",
        rates: [
            {
                name: "Dung hợp cánh trắng, xanh lá, xanh dương, tím",
                value: "100, 80, 50, 30%",
                snippet: "[4]int{100, 80, 50, 30}",
            },
            {
                name: "Dung hợp cao cấp, xanh dương",
                value: "50 tới 100% theo số nguyên liệu",
                snippet: "2: {50, 53, 58, 65, 74, 85, 100}",
            },
            {
                name: "Dung hợp cao cấp, tím",
                value: "30 tới 100% theo số nguyên liệu",
                snippet:
                    "3: {30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100}",
            },
        ],
    },
    {
        title: "Lông vũ",
        file: "internal/application/item/feather.go",
        source: "original",
        rates: [
            {
                name: "Tiến hóa lông trắng, xanh lá, xanh dương, tím",
                value: "100, 90, 75, 55%, mỗi đá may mắn cộng 5%",
                snippet: "map[int]int{0: 100, 1: 90, 2: 75, 3: 55}",
            },
            {
                name: "Pha chế ra lông 2 hoặc 3 thuộc tính",
                value: "60, 30%, mỗi đá may mắn cộng 10%",
                snippet: "map[int]int{2: 60, 3: 30}",
            },
        ],
    },
    {
        title: "Nâng màu trang bị pet",
        file: "internal/application/item/pet_equipment.go",
        source: "original",
        rates: [
            {
                name: "Từ trắng, xanh lá, xanh dương, tím lên màu kế",
                value: "80, 50, 30, 20%",
                snippet:
                    "{{2334, 1, 80}, {2334, 2, 50}, {2334, 4, 30}, {2335, 8, 20}}",
            },
        ],
    },
    {
        title: "Cường hóa và dung hợp pet",
        file: "internal/domain/pet/workshop.go",
        source: "original",
        rates: [
            {
                name: "Lên sao 1 đến 12",
                value: "100, 100, 90, 80, 70, 60, 50, 30, 30, 30, 30, 20%",
                snippet:
                    "{100, 100, 100, 90, 80, 70, 60, 50, 30, 30, 30, 30, 20}",
            },
            {
                name: "Khi có buff may mắn",
                value: "100, 100, 100, 100, 100, 90, 75, 50, 50, 50, 50, 35%",
                snippet:
                    "{100, 100, 100, 100, 100, 100, 90, 75, 50, 50, 50, 50, 35}",
            },
            {
                name: "Dung hợp theo màu",
                value: "100, 80, 50, 30%",
                snippet: "[...]int{100, 80, 50, 30}",
            },
            {
                name: "Đá may mắn",
                value: "mỗi viên cộng 20%",
                snippet: "LuckStonePercent = 20",
            },
        ],
    },
    {
        title: "Bắt pet",
        file: "internal/application/combat/catch.go",
        source: "estimate",
        note: "Tăng khi quái mất máu, chia cho độ khó của quái. Bẫy cộng thêm, mồi nhân lên.",
        rates: [
            {
                name: "Cao nhất",
                value: "95%",
                snippet: "maxCatchRate  = 95",
            },
            {
                name: "Pet nhiệm vụ đang cần",
                value: "100%",
                snippet: "sureCatchRate = 100",
            },
        ],
    },
    {
        title: "Kỳ Linh",
        file: "internal/application/item/spirit_forge.go",
        source: "estimate",
        rates: [
            {
                name: "Dòng ra đúng giá trị cao nhất",
                value: "2%",
                snippet: "spiritFullChance = 0.02",
            },
        ],
    },
    {
        title: "Thần khí, màu dòng khi tẩy luyện",
        file: "internal/application/magicweapon/refine_rules.go",
        source: "estimate",
        rates: [
            {
                name: "Bốn màu từ thấp tới cao",
                value: "50, 30, 18, 2%",
                snippet: "lineColorOdds = [4]int{50, 30, 18, 2}",
            },
        ],
    },
    {
        title: "Ghép Ma Tâm",
        file: "internal/application/monsterheart/forge.go",
        source: "estimate",
        rates: [
            {
                name: "Màu 1, ghép 2 đến 5 viên",
                value: "25, 50, 75, 100%",
                snippet: "1: {2: 25, 3: 50, 4: 75, 5: 100}",
            },
            {
                name: "Màu 2",
                value: "20, 40, 60, 80%",
                snippet: "2: {2: 20, 3: 40, 4: 60, 5: 80}",
            },
            {
                name: "Màu 3",
                value: "15, 30, 45, 60%",
                snippet: "3: {2: 15, 3: 30, 4: 45, 5: 60}",
            },
            {
                name: "Màu 4",
                value: "10, 20, 30, 40%",
                snippet: "4: {2: 10, 3: 20, 4: 30, 5: 40}",
            },
            {
                name: "Màu 5",
                value: "1, 5, 10, 20%",
                snippet: "5: {2: 1, 3: 5, 4: 10, 5: 20}",
            },
        ],
    },
    {
        title: "Mệnh Hồn",
        file: "internal/application/soul/prey.go",
        source: "estimate",
        rates: [
            {
                name: "Pha lê 1 đến 4 thắp sáng pha lê kế tiếp",
                value: "50, 40, 30, 20%",
                snippet: "map[int]int{1: 50, 2: 40, 3: 30, 4: 20}",
            },
        ],
    },
    {
        title: "Giác Tỉnh",
        file: "internal/application/awaken/gacha.go",
        source: "estimate",
        note: "Tỉ lệ gốc của từng cấp nằm trong bảng data_tbl_awakening.",
        rates: [
            {
                name: "Cộng thêm sau mỗi lần thất bại",
                value: "1%",
                snippet: "AwakenPityStepPercent = 1",
            },
        ],
    },
    {
        title: "Tiểu tiên trưởng thành",
        file: "internal/application/fairy/grow.go",
        source: "estimate",
        rates: [
            {
                name: "Bạo kích nhỏ",
                value: "5%",
                snippet: "smallCritPercent = 5",
            },
            {
                name: "Bạo kích lớn",
                value: "1%",
                snippet: "bigCritPercent   = 1",
            },
        ],
    },
    {
        title: "Quái chặn đường",
        file: "internal/presentation/rtmp/handlers/combat/encounters.go",
        source: "estimate",
        note: "Bản đồ nào có tỉ lệ riêng trong dữ liệu thì theo bản đồ đó.",
        rates: [
            {
                name: "Bản đồ không ghi tỉ lệ",
                value: "30% mỗi lần kiểm tra",
                snippet: "defaultRandomEncounterRate = 0.3",
            },
            {
                name: "Cao nhất",
                value: "75%",
                snippet: "maxRandomEncounterRate     = 0.75",
            },
        ],
    },
    {
        title: "Đồ rơi khi đang làm nhiệm vụ",
        file: "internal/application/combat/rewards.go",
        source: "estimate",
        rates: [
            {
                name: "Món nhiệm vụ đang cần",
                value: "gấp 5 lần tỉ lệ rơi",
                snippet: "questItemDropRateMultiplier = 5",
            },
        ],
    },
]
