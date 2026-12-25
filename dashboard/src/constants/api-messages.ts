export const API_MESSAGES = {
    common: {
        apiError: "API Error",
        unexpectedError: "An unexpected error occurred",
        invalidRequestPayload: "Invalid request payload",
        invalidRequestPayloadLowercase: "invalid request payload",
        invalidRequest: "Invalid request",
        unknownError: "Unknown error",
        unknownErrorLowercase: "unknown error",
        missingDatabaseURL:
            "Database connection failed. Check Supabase configuration.",
    },
    admin: {
        loginRequired: "Admin login required",
        mfaRequired: "Two-step verification is required for this role",
        roleForbidden: "Your account does not have permission for this",
        crossOriginForbidden: "Request must come from the dashboard",
        rateLimited: "Too many requests. Try again in a minute",
        reasonRequired: "A reason of 5 to 500 characters is required",
        actionCancelled: "Action cancelled",
        authUnavailable: "Could not check your permissions. Try again",
        gmLogUnavailable:
            "The change was not made because the GM log is unavailable. Try again",
        historyUnavailable: "Could not load the player history. Try again",
        gameDataUnavailable:
            "Không đọc hoặc ghi được dữ liệu game. Xem nhật ký của trang quản trị.",
        dataUnavailable: "Không đọc hoặc ghi được dữ liệu. Hãy thử lại",
        onlineUnknown:
            "Máy chủ game không trả lời nên chưa biết ai đang online",
        accountMissing: "Không có tài khoản này",
        slugTaken: "Đường dẫn này đã dùng cho bài khác",
        watchUnavailable:
            "Không đọc hoặc ghi được dữ liệu cảnh báo. Hãy thử lại",
        eventsUnavailable: "Không đọc hoặc ghi được lịch sự kiện. Hãy thử lại",
        boostGone: "Hệ số này đã hết giờ hoặc đã bị hủy",
        donateUnavailable: "Không đọc hoặc ghi được dữ liệu donate. Hãy thử lại",
        donateOff: "Donate đang tắt. Bật công tắc trước khi thêm",
        donateTestOnly:
            "Đăng nhập hai bước đang tắt, nên chỉ được dùng kênh Thử nghiệm",
        donateNoAccount: "Không tìm thấy tài khoản, hoặc tài khoản đã đóng",
        donateDuplicate: "Mã giao dịch này đã được nhập. Không cộng thêm lần nữa",
        donateNoOrder: "Không tìm thấy phiếu này",
        donateAlreadyReversed: "Phiếu này đã được đảo trước đó",
        donateItemUnknown: "Không có vật phẩm này trong dữ liệu game",
        donateMilestoneTaken: "Đã có mốc với số coin này",
        snapshotsUnavailable: "Không tải được bản lưu. Hãy thử lại",
        snapshotNotFound: "Bản lưu này không còn",
        backupUnavailable: "Không tải được tình trạng sao lưu. Hãy thử lại",
        gmLogReadFailed: "Không tải được nhật ký. Hãy thử lại",
        reportUnavailable: "Could not load the report. Try again",
        adminSecretRequired: "Admin secret is required",
        adminServerEnvRequired:
            "Set GAME_SERVER_HTTP_URL or ADMIN_SERVER_API_URL in dashboard env",
        failedToReachAdminServer: "Failed to reach admin server",
    },
    creatures: {
        monsterApprFileNotFound: "monster_appr.json not found",
        monsterApprParseFailed: "failed to parse monster_appr.json",
        imageDirectoryNotFound: "creature image directory not found",
        imageDirectoryScanFailed: "failed to scan image directory",
    },
    boxItems: {
        awardOptionsLoadFailed: "Failed to load award options",
        invalidAwardType: "award type is not supported",
    },
    dailySigninRewards: {
        loadFailed: "Failed to load daily sign-in rewards",
        saveFailed: "Failed to save daily sign-in rewards",
        deleteFailed: "Failed to delete daily sign-in reward",
        invalidPayload: "rewards payload is invalid",
        invalidInc: "inc must be 1, 2 or 4",
        invalidItemId: "itemId must be a positive integer",
        invalidQuantity: "quantity must be a positive integer",
        invalidRewardId: "reward id must be a positive integer",
    },
    items: {
        dressPanelOptionsLoadFailed: "Failed to load dress panel options",
        equipSuitDefaultsRequestInvalid:
            "itemId and setId must be positive integers.",
        equipSuitDefaultsLoadFailed: "Failed to load equip suit defaults",
        gemOptionsLoadFailed: "Failed to load gem options",
    },
    map: {
        chunksLoadFailed: "Failed to load map chunks",
        tilesLoadFailed: "Failed to load map data",
    },
    giftCodes: {
        giftCodeLengthInvalid: "gift code must be 4-64 chars",
        giftCodeCharactersInvalid: "gift code contains invalid characters",
        giftCodeNotEnterable:
            "gift code is invalid: it must start with N, G, D, A or O, or have exactly 9 characters",
        generateLengthInvalid: "random part must be 8 to 32 characters",
        campaignKeyTooLong: "campaign key too long",
        campaignKeyCharactersInvalid:
            "campaign key contains invalid characters",
        timestampInvalid: "invalid timestamp",
        rewardsRequired: "at least one reward is required",
        rewardTypeRequired: "reward type is required",
        itemIDRequired: "itemId is required",
        codesOrGeneratorRequired:
            "at least one code or a generator is required",
        codesAndGeneratorConflict: "use explicit codes or generate, not both",
        campaignIDRequired: "campaignId is required",
        activeRequired: "active is required",
        campaignNotFound: "campaign not found",
        updatedCampaignNotFound: "updated campaign not found",
        createdCampaignNotFound: "created campaign not found",
        campaignNameRequired: "campaign name is required",
        endsAtBeforeStartsAt: "endsAt must be after startsAt",
        usageLimitsInvalid: "usage limits must be non-negative",
        codeMaxUsesInvalid: "code max uses must be non-negative",
        redeemedCampaignCodesImmutable:
            "cannot modify codes for redeemed campaign",
        redeemedCampaignDeleteForbidden: "cannot delete redeemed campaign",
        campaignExists: "campaign key already exists",
        codeExists: "gift code already exists",
    },
    sendPlayerItem: {
        invalidOptionsObject: "options must be an object",
        invalidTemplateTableId: "templateTableId must be 19 or 29",
        invalidPropLinesArray: "options.propLines must be an array",
        invalidPropLineItem: "each options.propLines item must be an object",
        invalidPropLineSlot:
            "propLines[].slot must be one of main1, main2, prop1, prop2, active",
        invalidPropLineType: "propLines[].type must be a positive integer",
        invalidPropLineValue: "propLines[].value must be >= 0",
        invalidGemsArray: "options.gems must be an array",
        invalidGemValue: "all options.gems values must be positive integers",
        invalidRawPropertiesObject: "options.rawProperties must be an object",
        invalidColor: "options.color must be >= 0",
        invalidStrengthenLevel: "options.strengthenLevel must be >= 0",
        invalidEndureLeft: "options.endureLeft must be >= 0",
        invalidEndureMax: "options.endureMax must be >= 0",
        invalidElement: "options.element must be >= 0",
        invalidPreNameType: "options.preNameType must be >= 0",
        invalidHoleNum: "options.holeNum must be between 0 and 10",
        invalidBindMainPropNum:
            "options.bindMainPropNum1 and options.bindMainPropNum2 must be >= 0",
        invalidPlayerID: "playerId must be a positive integer",
        invalidItemID: "itemId must be a positive integer",
        invalidCount: "count must be a positive integer",
        countTooLarge: "count is too large",
        itemSavedToDatabase:
            "Item has been saved to DB. If the character is online, relog or inventory refresh may be needed.",
    },
    client: {
        giftCodeCampaignsLoadFailed: "Failed to load gift code campaigns",
        giftCodeCampaignCreateFailed: "Failed to create campaign",
        giftCodeCampaignUpdateFailed: "Failed to update campaign",
        giftCodeCampaignStatusUpdateFailed: "Failed to update campaign status",
        giftCodeCampaignDeleteFailed: "Failed to delete campaign",
    },
} as const

export const API_MESSAGE_BUILDERS = {
    giftCodes: {
        rewardAmountMustBePositive: (rewardType: string) =>
            `reward amount must be positive for ${rewardType}`,
        unsupportedRewardType: (rewardType: string) =>
            `unsupported reward type: ${rewardType}`,
        duplicateCode: (code: string) => `duplicate code: ${code}`,
        generateCountOutOfRange: (maxCount: number) =>
            `generate count must be between 1 and ${maxCount}`,
        missingItemTemplate: (itemID: number) =>
            `item reward references missing item template: ${itemID}`,
        resolveServerKeyFailed: (serverKey: string) =>
            `resolve server key ${serverKey} failed`,
    },
    sendPlayerItem: {
        playerNotFound: (playerID: number) => `Character ${playerID} not found`,
        itemTemplateNotFound: (itemID: number, templateTableId?: number) =>
            templateTableId
                ? `Item template ${itemID} not found in table ${templateTableId}`
                : `Item template ${itemID} not found`,
        inventoryFull: (requiredSlots: number, availableSlots: number) =>
            `Player inventory is full. Required ${requiredSlots} slot(s), available ${availableSlots}.`,
    },
} as const
