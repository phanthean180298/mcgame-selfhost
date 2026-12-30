export const API_MESSAGES = {
    common: {
        apiError: "API Error",
        unexpectedError: "Có lỗi ngoài dự kiến",
        invalidRequestPayload: "Dữ liệu gửi lên không hợp lệ",
        invalidRequestPayloadLowercase: "Dữ liệu gửi lên không hợp lệ",
        invalidRequest: "Yêu cầu không hợp lệ",
        unknownError: "Lỗi không rõ",
        unknownErrorLowercase: "unknown error",
        missingDatabaseURL:
            "Không kết nối được cơ sở dữ liệu.",
    },
    admin: {
        loginRequired: "Cần đăng nhập quản trị",
        mfaRequired: "Two-step verification is required for this role",
        roleForbidden: "Tài khoản của bạn không có quyền này",
        crossOriginForbidden: "Yêu cầu phải đi từ trang quản trị",
        rateLimited: "Thao tác quá nhanh. Thử lại sau một phút",
        reasonRequired: "Cần có lý do từ 5 đến 500 ký tự",
        actionCancelled: "Đã hủy",
        authUnavailable: "Không kiểm tra được quyền. Thử lại",
        gmLogUnavailable:
            "Chưa đổi gì vì không ghi được nhật ký quản trị. Thử lại",
        historyUnavailable: "Không tải được lịch sử người chơi. Thử lại",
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
        reportUnavailable: "Không tải được báo cáo. Thử lại",
        adminSecretRequired: "Thiếu khóa của máy chủ quản trị",
        adminServerEnvRequired:
            "Trang quản trị chưa được đặt địa chỉ máy chủ game",
        failedToReachAdminServer: "Không kết nối được máy chủ game",
    },
    boxItems: {
        awardOptionsLoadFailed: "Không tải được danh sách phần thưởng",
        invalidAwardType: "Loại phần thưởng này không dùng được",
    },
    dailySigninRewards: {
        loadFailed: "Không tải được quà điểm danh",
        saveFailed: "Không lưu được quà điểm danh",
        deleteFailed: "Không xóa được quà điểm danh",
        invalidPayload: "Danh sách quà không hợp lệ",
        invalidInc: "inc must be 1, 2 or 4",
        invalidItemId: "Mã vật phẩm phải là số nguyên lớn hơn 0",
        invalidQuantity: "Số lượng phải là số nguyên lớn hơn 0",
        invalidRewardId: "Mã phần quà phải là số nguyên lớn hơn 0",
    },
    items: {
        dressPanelOptionsLoadFailed: "Không tải được danh sách thời trang",
        equipSuitDefaultsRequestInvalid:
            "Mã vật phẩm và mã bộ phải là số nguyên lớn hơn 0.",
        equipSuitDefaultsLoadFailed: "Không tải được bộ trang bị",
        gemOptionsLoadFailed: "Không tải được danh sách bảo thạch",
    },
    map: {
        chunksLoadFailed: "Không tải được mảnh bản đồ",
        tilesLoadFailed: "Không tải được bản đồ",
    },
    giftCodes: {
        giftCodeLengthInvalid: "gift code must be 4-64 chars",
        giftCodeCharactersInvalid: "Mã quà có ký tự không dùng được",
        giftCodeNotEnterable:
            "Mã không dùng được: mã phải bắt đầu bằng N, G, D, A, O hoặc có đúng 9 ký tự",
        generateLengthInvalid: "Phần ngẫu nhiên của mã phải từ 8 đến 32 ký tự",
        campaignKeyTooLong: "Khóa của đợt mã quá dài",
        campaignKeyCharactersInvalid:
            "Khóa của đợt mã có ký tự không dùng được",
        timestampInvalid: "invalid timestamp",
        rewardsRequired: "Cần ít nhất một phần quà",
        rewardTypeRequired: "Thiếu loại phần quà",
        itemIDRequired: "Thiếu mã vật phẩm",
        codesOrGeneratorRequired:
            "Cần ít nhất một mã, hoặc cho tạo tự động",
        codesAndGeneratorConflict: "Chỉ nhập mã hoặc tạo tự động, không dùng cả hai",
        campaignIDRequired: "Thiếu mã đợt",
        activeRequired: "Thiếu trạng thái",
        campaignNotFound: "Không tìm thấy đợt mã",
        updatedCampaignNotFound: "Không đọc lại được đợt mã vừa sửa",
        createdCampaignNotFound: "Không đọc lại được đợt mã vừa tạo",
        campaignNameRequired: "Cần có tên đợt mã",
        endsAtBeforeStartsAt: "Ngày kết thúc phải sau ngày bắt đầu",
        usageLimitsInvalid: "usage limits must be non-negative",
        codeMaxUsesInvalid: "code max uses must be non-negative",
        redeemedCampaignCodesImmutable:
            "Đã có người dùng mã nên không đổi danh sách mã được",
        redeemedCampaignDeleteForbidden: "Đã có người dùng mã nên không xóa được",
        campaignExists: "Khóa của đợt mã đã có",
        codeExists: "Mã quà này đã có",
    },
    sendPlayerItem: {
        invalidOptionsObject: "Tùy chọn không hợp lệ",
        invalidTemplateTableId: "Loại phải là vật phẩm hoặc trang bị",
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
        invalidPlayerID: "Mã nhân vật phải là số nguyên lớn hơn 0",
        invalidItemID: "Mã vật phẩm phải là số nguyên lớn hơn 0",
        invalidCount: "Số lượng phải là số nguyên lớn hơn 0",
        countTooLarge: "Số lượng quá lớn",
        itemSavedToDatabase:
            "Đã lưu vật phẩm. Nếu nhân vật đang online thì có thể phải đăng nhập lại mới thấy.",
    },
    client: {
        giftCodeCampaignsLoadFailed: "Không tải được mã quà",
        giftCodeCampaignCreateFailed: "Không tạo được đợt mã",
        giftCodeCampaignUpdateFailed: "Không cập nhật được đợt mã",
        giftCodeCampaignStatusUpdateFailed: "Không đổi được trạng thái đợt mã",
        giftCodeCampaignDeleteFailed: "Không xóa được đợt mã",
    },
} as const

export const API_MESSAGE_BUILDERS = {
    giftCodes: {
        rewardAmountMustBePositive: (rewardType: string) =>
            `Số lượng của ${rewardType} phải lớn hơn 0`,
        unsupportedRewardType: (rewardType: string) =>
            `Không dùng được loại quà: ${rewardType}`,
        duplicateCode: (code: string) => `Mã bị trùng: ${code}`,
        generateCountOutOfRange: (maxCount: number) =>
            `Số mã tạo tự động phải từ 1 đến ${maxCount}`,
        missingItemTemplate: (itemID: number) =>
            `Không có vật phẩm mang mã ${itemID}`,
        resolveServerKeyFailed: (serverKey: string) =>
            `Không tìm được máy chủ ${serverKey}`,
    },
    sendPlayerItem: {
        playerNotFound: (playerID: number) => `Không tìm thấy nhân vật ${playerID}`,
        itemTemplateNotFound: (itemID: number, templateTableId?: number) =>
            templateTableId
                ? `Không có vật phẩm ${itemID} trong bảng ${templateTableId}`
                : `Không có vật phẩm ${itemID}`,
        inventoryFull: (requiredSlots: number, availableSlots: number) =>
            `Túi đã đầy. Cần ${requiredSlots} ô, còn ${availableSlots} ô.`,
    },
} as const
