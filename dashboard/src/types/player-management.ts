export type PlayerActionRequest = {
    action: string
    targetId: number
    payload?: Record<string, unknown>
    reason?: string
}

export type PlayerActionResponse = {
    ok: boolean
    action: string
    targetId: number
    deliveryMode?: string
    statusMessage?: string
    data?: unknown
}

export type PlayerDetailData = {
    character: Record<string, unknown>
    online: boolean
    session?: {
        mapId: number
        channelId: number
        positionX: number
        positionY: number
        connectedAt?: string
    }
}

export const CURRENCY_GROUPS = [
    "Tiền chính",
    "Đấu trường",
    "Sự kiện",
    "Bang hội",
    "Đặc biệt",
    "Pha lê ma thuật",
    "Shop của NPC",
    "Mệnh hồn",
    "Trang trí",
    "Liên máy chủ",
    "Hằng ngày và khác",
    "Cấp và kinh nghiệm",
    "Chân hồn pet",
    "Chiến linh",
    "Ma năng",
    "Hắc Diệu Thạch",
    "Đá pet",
    "Trận pháp và tinh cung",
    "Thiên phú pet",
    "Ấn thạch",
] as const

export type CurrencyGroup = (typeof CURRENCY_GROUPS)[number]

export type CurrencyOption = {
    key: string
    label: string
    group: CurrencyGroup
    dtoKey: string
    editable?: boolean
    description?: string
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
    { key: "money", label: "Bạc", group: "Tiền chính", dtoKey: "money" },
    { key: "moneyBind", label: "Bạc khóa", group: "Tiền chính", dtoKey: "moneyBind" },
    { key: "gold", label: "Vàng", group: "Tiền chính", dtoKey: "gold" },
    { key: "goldBind", label: "Vàng khóa", group: "Tiền chính", dtoKey: "goldBind" },
    { key: "honor", label: "Danh vọng", group: "Tiền chính", dtoKey: "honor" },

    { key: "btPnt", label: "Điểm Đấu Trường", group: "Đấu trường", dtoKey: "arenaPoints" },
    { key: "dogM", label: "Huy Chương Cẩu", group: "Đấu trường", dtoKey: "dogMedal" },
    { key: "cbM", label: "Huy Chương Achilles", group: "Đấu trường", dtoKey: "achillesMedal" },
    { key: "act", label: "Huy Chương Liên Minh", group: "Đấu trường", dtoKey: "groupPvpMedal" },
    { key: "paPnt", label: "Điểm Đấu Trường Pet", group: "Đấu trường", dtoKey: "petArenaPoint" },
    { key: "wildPnt", label: "Điểm Hoang Thú", group: "Đấu trường", dtoKey: "wildArenaPoint" },
    { key: "petPK_202504", label: "Điểm HĐ Đấu Trường Pet", group: "Đấu trường", dtoKey: "petArenaActPoint" },

    { key: "yuandan", label: "Điểm Năm Mới", group: "Sự kiện", dtoKey: "newYearPoint", description: "Khóa có thêm năm (yuandan24) cũng tính vào đây" },
    { key: "lyP14", label: "Điểm Tết", group: "Sự kiện", dtoKey: "lunaPoint", description: "Mọi khóa bắt đầu bằng lyP_ cũng tính vào đây" },
    { key: "vtP14", label: "Điểm Valentine", group: "Sự kiện", dtoKey: "valentinePoint", description: "Mọi khóa bắt đầu bằng vtP_ cũng tính vào đây" },
    { key: "ltP14", label: "Điểm Lồng Đèn", group: "Sự kiện", dtoKey: "lanternPoint", description: "Mọi khóa bắt đầu bằng ltP_ cũng tính vào đây" },
    { key: "lbP14", label: "Điểm Lao Động", group: "Sự kiện", dtoKey: "laborPoint", description: "Mọi khóa bắt đầu bằng lbP_ cũng tính vào đây" },
    { key: "fishPnt", label: "Điểm Câu Cá", group: "Sự kiện", dtoKey: "fishingPoint" },
    { key: "xP23", label: "Điểm Thất Tịch", group: "Sự kiện", dtoKey: "qixiPoint" },
    { key: "smP14", label: "Điểm Mùa Hè", group: "Sự kiện", dtoKey: "summerPoint", description: "Mọi khóa bắt đầu bằng smP_ cũng tính vào đây" },
    { key: "thBirthPnt5", label: "Điểm Sinh Nhật", group: "Sự kiện", dtoKey: "annualThird" },
    { key: "christmas", label: "Điểm Giáng Sinh", group: "Sự kiện", dtoKey: "xmasPoint", description: "Khóa christmas có thêm năm cũng tính vào đây" },
    { key: "nationalDayPnt", label: "Điểm Quốc Khánh", group: "Sự kiện", dtoKey: "nationalDayPoint" },
    { key: "wcPnt18", label: "Điểm World Cup", group: "Sự kiện", dtoKey: "worldCupPoint" },
    { key: "wcPnt18gold", label: "Vàng World Cup", group: "Sự kiện", dtoKey: "goldWorldCup" },
    { key: "a5Pnt", label: "Điểm Olympic", group: "Sự kiện", dtoKey: "summerGamePoint" },
    { key: "anni2017", label: "Điểm Chu Niên", group: "Sự kiện", dtoKey: "anniversaryPoint", description: "Khóa có số năm nhưng dùng lâu dài" },
    { key: "d11Pnt2020", label: "Điểm Độc Thân", group: "Sự kiện", dtoKey: "double11Point" },
    { key: "explorerPnt", label: "Điểm ShowTime", group: "Sự kiện", dtoKey: "showTimePoint" },
    { key: "st2312Pnt", label: "Điểm Tiêu Hao Chu Niên", group: "Sự kiện", dtoKey: "anniConsumePoint" },
    { key: "txkc2508p", label: "Điểm ShowTime 2", group: "Sự kiện", dtoKey: "showTime2Point" },

    { key: "guildContrib", label: "Cống Hiến Bang Hội", group: "Bang hội", dtoKey: "guildContrib" },
    { key: "donateContrib", label: "Cống Hiến Quyên Góp", group: "Bang hội", dtoKey: "donateContrib" },

    { key: "petChip", label: "Mảnh Thú Cưỡi", group: "Đặc biệt", dtoKey: "petChip" },
    { key: "petguardout", label: "Vệ Sĩ Pet (Ra)", group: "Đặc biệt", dtoKey: "petguardout" },
    { key: "petguardin", label: "Vệ Sĩ Pet (Vào)", group: "Đặc biệt", dtoKey: "petguardin" },
    { key: "shishangdian", label: "Vàng Shop", group: "Đặc biệt", dtoKey: "shishangdian", description: "Bằng với vàng Shop của nhân vật" },
    { key: "mcbeans", label: "MC Beans", group: "Đặc biệt", dtoKey: "mcbeans" },

    { key: "magiccystalrec", label: "Bụi Ma Thuật", group: "Pha lê ma thuật", dtoKey: "magiccystalrec" },
    { key: "magiccystalpre", label: "Pha Lê Vĩnh Hằng", group: "Pha lê ma thuật", dtoKey: "magiccystalpre" },
    { key: "magiccystallimit", label: "Pha Lê Cực Hạn", group: "Pha lê ma thuật", dtoKey: "magiccystallimit" },

    { key: "wisdonCrystal", label: "Kết Tinh Trí Thạch", group: "Shop của NPC", dtoKey: "wisdonCrystal", description: "Khóa viết theo đúng chữ trong game" },
    { key: "couragePoint", label: "Điểm Dũng Khí", group: "Shop của NPC", dtoKey: "couragePoint" },
    { key: "heroScore2507", label: "Điểm Anh Hùng", group: "Shop của NPC", dtoKey: "heroScore2507" },
    { key: "xmCandy24", label: "Kẹo Giáng Sinh", group: "Shop của NPC", dtoKey: "xmCandy24" },
    { key: "xcds2403p", label: "Điểm Thưởng Sự Kiện", group: "Shop của NPC", dtoKey: "xcds2403p" },

    { key: "mysteryCrystal", label: "Kết Tinh Thần Bí", group: "Mệnh hồn", dtoKey: "mysteryCrystal" },

    { key: "decoSilver", label: "Bí Ngân", group: "Trang trí", dtoKey: "decoSilver" },
    { key: "runeExp", label: "Exp Phù Văn", group: "Trang trí", dtoKey: "runeExp" },

    { key: "yijieElement", label: "Nguyên Tố Cao Năng", group: "Liên máy chủ", dtoKey: "yijieElement" },

    { key: "rebatepoint", label: "Ma Lực Chi Tinh", group: "Hằng ngày và khác", dtoKey: "rebatepoint" },
    { key: "exPoint", label: "Đổi Điểm Thưởng", group: "Hằng ngày và khác", dtoKey: "exPoint" },
    { key: "point", label: "Điểm", group: "Hằng ngày và khác", dtoKey: "point" },
    { key: "threePvpPnt", label: "Huy Chương Dũng Sĩ", group: "Hằng ngày và khác", dtoKey: "threePvpPnt" },

    { key: "soulPnt", label: "Pha Lê", group: "Cấp và kinh nghiệm", dtoKey: "soulPnt", description: "Cũng sửa được ở thẻ Cấp và kinh nghiệm" },
    { key: "movePnt", label: "Điểm Hành Động", group: "Cấp và kinh nghiệm", dtoKey: "movePnt", editable: false, description: "Tự đặt lại mỗi ngày nên không sửa ở đây" },

    { key: "realSoulStone", label: "Chân Hồn Thạch", group: "Chân hồn pet", dtoKey: "realSoulStone" },
    { key: "realSoulCrystal", label: "Kết Tinh Thần Dụ", group: "Chân hồn pet", dtoKey: "realSoulCrystal" },
    { key: "realSoulWater", label: "Lộ Thu Thập", group: "Chân hồn pet", dtoKey: "realSoulWater" },

    { key: "warSprite", label: "Dũng Khí Thạch", group: "Chiến linh", dtoKey: "warSprite", description: "Khác với phần chỉ số chiến linh" },
    { key: "battleSprite", label: "Ý Chí Thạch", group: "Chiến linh", dtoKey: "battleSprite" },

    { key: "monsterHeart", label: "Ma Năng", group: "Ma năng", dtoKey: "monsterHeart", description: "Khác với phần chỉ số ma năng" },
    { key: "mhjingshi", label: "Tâm Tinh Thạch", group: "Ma năng", dtoKey: "mhjingshi" },

    { key: "heiyaoshiPoint", label: "Hắc Diệu Thạch", group: "Hắc Diệu Thạch", dtoKey: "heiyaoshiPoint", description: "Khác với phần chỉ số hắc diệu thạch" },
    { key: "heiyaoshiPoint2", label: "Tinh Hoa Hắc Diệu Thạch", group: "Hắc Diệu Thạch", dtoKey: "heiyaoshiPoint2" },

    { key: "energyStone", label: "Tụ Linh Thạch", group: "Đá pet", dtoKey: "energyStone", description: "Tính theo nhân vật, không theo pet" },

    { key: "npPnt", label: "Năng Lượng Tự Nhiên", group: "Trận pháp và tinh cung", dtoKey: "npPnt" },
    { key: "elementPnt", label: "Nguyên Tố", group: "Trận pháp và tinh cung", dtoKey: "elementPnt" },
    { key: "starPnt", label: "Điểm Tinh Cung", group: "Trận pháp và tinh cung", dtoKey: "starPnt" },

    { key: "pvePoint", label: "Điểm PVE Pet", group: "Thiên phú pet", dtoKey: "pvePoint" },

    { key: "stoneSealPoint", label: "Điểm Ấn Thạch", group: "Ấn thạch", dtoKey: "stoneSealPoint" },
]

export type PlayerActionType =
    | "kick"
    | "transport"
    | "set_currency"
    | "set_attributes"
    | "advance_progression"
    | "set_progression"
    | "set_combat_stats"
    | "set_resources"
    | "set_dress_panel"
    | "set_life_skills"
    | "set_gm_level"
    | "remove_item"
    | "update_item"
    | "get_inventory"
    | "get_pets"
    | "update_pet"
    | "delete_pet"
    | "player_detail"
    | "get_feature_states"
    | "set_feature_state"
    | "get_relationships"
    | "set_relationship"
    | "delete_relationship"
    | "ban_account"
    | "unban_account"
    | "restore_item"
    | "restore_snapshot"
    | "restore_snapshot_item"
    | "mute_chat"
    | "unmute_chat"

export type Relationship = {
    id: number
    otherId: number
    otherName: string
    type: number
    groupId: number
    nickname: string
    intimacy: number
    createdAt: string
}

export const RELATIONSHIP_TYPES: { value: number; label: string }[] = [
    { value: 0, label: "Bạn bè" },
    { value: 1, label: "Danh sách đen" },
    { value: 2, label: "Kẻ thù" },
    { value: 3, label: "Phu thê" },
    { value: 4, label: "Sư đồ" },
    { value: 5, label: "Kết nghĩa" },
]

export type FeatureState = {
    featureKey: string
    state: Record<string, unknown>
}

export type FeatureScalarField = {
    path: string
    label: string
    min?: number
    max?: number
}

export type FeatureSystem = {
    featureKey: string
    label: string
    scalarFields?: FeatureScalarField[]
}

export const FEATURE_SYSTEMS: FeatureSystem[] = [
    {
        featureKey: "monster_heart",
        label: "Ma Năng",
    },
    {
        featureKey: "rune",
        label: "Phù Văn",
        scalarFields: [{ path: "upLvlHole", label: "Cấp mở lỗ" }],
    },
    {
        featureKey: "rune_chip",
        label: "Mảnh Phù Văn",
    },
    {
        featureKey: "magic_array",
        label: "Trận Pháp",
        scalarFields: [
            { path: "pickCount", label: "Lượt nhặt", min: 0, max: 12 },
            { path: "refreshCount", label: "Lượt làm mới", min: 0, max: 10 },
            { path: "buyPickCount", label: "Lượt nhặt đã mua", min: 0 },
        ],
    },
    {
        featureKey: "mystery_treasure",
        label: "Bí Bảo",
        scalarFields: [
            { path: "skiLvl", label: "Cấp kỹ năng", min: 0 },
            { path: "skiPt", label: "Điểm kỹ năng", min: 0 },
        ],
    },
    {
        featureKey: "deco_hole",
        label: "Lỗ Trang Trí",
    },
    {
        featureKey: "explorer_medal",
        label: "Huy Chương Thám Hiểm",
        scalarFields: [
            { path: "level", label: "Cấp", min: 0, max: 100 },
            { path: "score", label: "Điểm", min: 0 },
        ],
    },
    {
        featureKey: "pet_pve",
        label: "Pet PVE",
        scalarFields: [
            { path: "ppvefloor", label: "Tầng PVE", min: 0, max: 150 },
            { path: "freeTime", label: "Lượt miễn phí", min: 0, max: 3 },
        ],
    },
]

export type InventoryItem = {
    id: number
    templateId: number
    templateName: string
    templateTableId: number
    itemType: number
    slotType: number
    slotIndex: number
    sid: number
    stackCount: number
    isBound: boolean
    colorCode: number
    enchantLevel: number
    starLevel: number
    durability?: number | null
    maxDurability?: number | null
    iconCode: number
    resCode: number
    preNameType: number
    properties?: Record<string, unknown>
}

export type InventoryData = {
    bagSlots: number
    bankSlots: number
    tempBagSlots: number
    questBagSlots: number
    petItemBagSlots: number
    petSlots: number
    equipSlots: number
    items: InventoryItem[]
}

export type PetData = {
    id: number
    tid: number
    petName: string
    level: number
    exp: number
    upgradeNum: number
    element: number
    evolutionLv: number
    growRate: number
    currentHp: number
    currentMp: number
    hpMax: number
    mpMax: number
    aptStrength: number
    aptAgility: number
    aptStamina: number
    aptIntelligence: number
    aptEnergy: number
    aptStrengthEx: number
    aptAgilityEx: number
    aptStaminaEx: number
    aptIntelligenceEx: number
    aptEnergyEx: number
    binded?: string | number
    state?: number
    featherLevel?: number
    attack?: number
    defense?: number
    magicAttack?: number
    magicDefense?: number
    speed?: number
    creatureData?: Record<string, unknown>
    [key: string]: unknown
}

export type PetsData = {
    petSlots: number
    pets: PetData[]
}

export const SLOT_TYPE_EQUIPPED = 1
export const SLOT_TYPE_BAG = 0
export const SLOT_TYPE_BANK = 2
export const SLOT_TYPE_TEMPBAG = 3
export const SLOT_TYPE_QUESTBAG = 4
export const SLOT_TYPE_PETITEMBAG = 5
export const SLOT_TYPE_PETEQUIPPED = 6

export const SLOTS_PER_BAG_PAGE = 30

export const COLOR_PREFIX: Record<
    number,
    { prefix: string; hex: string; label: string }
> = {
    0: { prefix: "", hex: "#FFFFFF", label: "Mặc định" },
    1: { prefix: "Bình Thường", hex: "#FFFFFF", label: "Trắng" },
    2: { prefix: "Cường Hóa", hex: "#22C55E", label: "Lục" },
    3: { prefix: "Tinh Xảo", hex: "#3B82F6", label: "Lam" },
    4: { prefix: "Hoàn Mỹ", hex: "#D946EF", label: "Tím" },
    5: { prefix: "Trác Việt", hex: "#F59E0B", label: "Cam" },
}

export const EQUIP_SLOT_LABELS: Array<{ index: number; label: string }> = [
    { index: 0, label: "Mũ" },
    { index: 1, label: "Đai" },
    { index: 2, label: "Vũ khí" },
    { index: 3, label: "Áo" },
    { index: 4, label: "Quần" },
    { index: 5, label: "Trang sức 1" },
    { index: 6, label: "Trợ thủ" },
    { index: 7, label: "Dây chuyền" },
    { index: 8, label: "Nhẫn" },
    { index: 9, label: "Hộ vai" },
    { index: 10, label: "Trang sức 2" },
    { index: 11, label: "Giày" },
    { index: 12, label: "Găng thu thập" },
    { index: 13, label: "Phi hành" },
    { index: 14, label: "Thần khí chính" },
    { index: 15, label: "Thần khí phụ 1" },
    { index: 16, label: "Thần khí phụ 2" },
    { index: 17, label: "Thần khí phụ 3" },
    { index: 18, label: "Thần khí phụ 4" },
    { index: 19, label: "Thần khí phụ 5" },
    { index: 20, label: "Thời trang" },
    { index: 21, label: "Cánh" },
]
