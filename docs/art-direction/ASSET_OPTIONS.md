# Cách làm lại hình ảnh game: so sánh và đề xuất

Ngày tra: 25/12/2026. Chưa mua, chưa cài gì. Đã thử 9 ảnh bằng ChatGPT, xem mục "Kết quả lượt 1". Chỗ ghi **[ước tính]** là tính từ giả định nêu ngay cạnh, chưa đo.

## Đề xuất

**AI tạo ảnh vẽ hình chính, Claude lo phần kỹ thuật, họa sĩ chỉ vẽ một số nhân vật quan trọng.**

- Công cụ tạo ảnh vẽ mặt trước, mặt sau và một vài tư thế khó của mỗi con.
- Claude tách nền, cắt khớp, dựng các hình động tác, ghép tấm, kiểm tra trong game.
- Bản đồ: dùng bản làm nét trước. Chỉ vẽ lại bằng AI nếu bài thử góc bản đồ thắng rõ.
- Họa sĩ: để dành cho khoảng 10 hình nhiều người nhìn nhất (trùm, nhân vật chính, tranh mở đầu), khi AI không đạt.
- Không mua Spine và không mua bộ quái có sẵn lúc này.

Lý do: AI là cách duy nhất vừa có khả năng đạt nét anime chibi, vừa đủ rẻ cho vài trăm hình. Điểm yếu là giữ một con giống nhau qua nhiều tư thế, nên phần đó giao cho cắt khớp bằng mã.

## Khối lượng thật

Đếm từ bộ hình đã đóng gói của `client-web`:

| Nhóm | Số mẫu | Số hình riêng mỗi mẫu |
|---|---|---|
| Quái và sinh vật (`NPC_CRE`) | 394, trong đó 149 mẫu xuất hiện trên bản đồ | thường 18 đến 26 |
| NPC (`NPC_FUNC`) | 282 | thường 3 |
| Nhân vật người chơi | 17 | 74 |
| Nền bản đồ | 122 nền cho 209 bản đồ | 1 |

**Nấm Xanh có 704 khung nhưng chỉ dùng 20 hình**: 10 hình nhìn từ trước, 10 hình từ sau. Hai hướng còn lại là lật gương. Trong 10 hình mỗi phía:

| Động tác | Số hình |
|---|---|
| Đứng | 3, gần giống nhau |
| Chạy | 1, hình nhòe |
| Đánh và dùng chiêu | 3 |
| Ngã, trúng đòn, thủ | mỗi thứ 1 |

Vì vậy mỗi quái cần khoảng 4 đến 6 hình vẽ thật (trước, sau, ngã, xoay người). Các hình còn lại dựng được từ những phần đã cắt. Đây là suy luận từ một con quái, bài thử phải xác nhận.

## So sánh các cách

| Cách | Đẹp theo kiểu Phan muốn | Giữ một con giống nhau | Chi phí cả game | Thời gian của Phan |
|---|---|---|---|---|
| **AI trên mạng + Claude cắt khớp** | Có khả năng đạt, cần thử | Khá, nhờ dựng từ cùng một hình | khoảng 450 đến 900 USD [ước tính] | duyệt từng đợt |
| AI vẽ đủ từng khung | Có khả năng đạt | Yếu: tay chân, vũ khí, cỡ hình hay lệch | cao hơn vài lần | nhiều, vì phải loại hình lỗi |
| AI miễn phí trên máy Mac | Thấp hơn, cần chỉnh nhiều | Yếu hơn | 0 USD, nhưng máy bận lâu | nhiều |
| Họa sĩ, studio | Tốt nhất nếu chọn đúng người | Tốt nhất | xem bảng dưới | nhiều: tìm người, mô tả, sửa |
| Bộ hình bán sẵn | Có bộ rất đúng kiểu | Tốt | khoảng 100 USD mỗi bộ | ít |
| Claude vẽ bằng mã | Không đạt, Phan đã chê | Tốt | 0 | đã mất nhiều |

Bộ hình bán sẵn thua ở điểm quan trọng nhất: người chơi cũ sẽ không nhận ra quái của mình.

## Công cụ tạo ảnh trên mạng

| Công cụ | Giá hiện tại | Điểm mạnh | Điểm yếu |
|---|---|---|---|
| **ChatGPT trong Codex** | [Plus 20 USD/tháng, đã gồm tạo ảnh](https://learn.chatgpt.com/docs/pricing); gói Free không có trong Codex | tài khoản đã đăng nhập sẵn trên Mac | mỗi ảnh tốn hạn mức gấp 3 đến 5 lượt thường; chưa kiểm tra tài khoản đang ở gói nào |
| OpenAI API, GPT-Image-2.6 | [vuông 1024: 0,043 USD (medium), 0,053 (high), 0,094 (xhigh)](https://developers.openai.com/api/docs/guides/image-generation), chưa tính ảnh mẫu gửi kèm | nền trong suốt, trả theo ảnh | cần tài khoản API riêng |
| Google Nano Banana 3 | [0,034 USD (1K), 0,050 (2K), 0,113 (4K)](https://ai.google.dev/gemini-api/docs/pricing) | [nền trong suốt, tách 3 đến 6 lớp, sửa theo vùng](https://ai.google.dev/gemini-api/docs/models/gemini-nano-banana-3) | không có hạng miễn phí |
| **Scenario** | [Starter 15 USD: 1.500 tín dụng; Pro 45 USD: 5.000](https://www.scenario.com/pricing); [2 đến 15 tín dụng mỗi ảnh](https://help.scenario.com/articles/7934059476-api-usage-and-credits-compute-units) | có mọi mô hình ở một chỗ; Starter dùng được API; xem được giá trước khi chạy | tín dụng đắt hơn mua thẳng nếu dùng mô hình 15 tín dụng; [luyện phong cách cần Pro](https://help.scenario.com/articles/4276871610-pricing-plans) |
| Midjourney | không mở được trang giá chính thức | tranh cảnh đẹp | chưa xác nhận được giá và điều khoản, nên không đề xuất |

**Quyền thương mại, theo trang của nhà cung cấp**

- OpenAI: [chuyển quyền với ảnh đầu ra cho người dùng](https://openai.com/policies/row-terms-of-use/), không bảo đảm ảnh là duy nhất.
- Google: [không nhận quyền sở hữu ảnh tạo ra](https://ai.google.dev/gemini-api/terms), có thể tạo ảnh tương tự cho người khác.
- Scenario: [gói trả tiền được dùng thương mại, gói miễn phí thì không](https://help.scenario.com/articles/1129045411-frequently-asked-questions-faq), và nâng cấp sau không áp dụng ngược cho ảnh cũ.
- Đưa hình gốc vào làm mẫu hoặc để luyện phong cách phụ thuộc quyền với hình gốc, hiện chưa xác nhận.

**Giới hạn đã thấy ở thử nghiệm của người khác**

- Bài [đánh giá Nano Banana 3](https://renoise.ai/blog/nano-banana-3-review): bốn góc nhìn của một nhân vật khớp tốt, nhưng dải 8 khung chạy bị kiếm nhảy vị trí và khung cuối lệch dáng.
- Diễn đàn OpenAI, [thử làm dải hình bằng gpt-image-2](https://community.openai.com/t/developing-sprite-sheets-with-gpt-image-2/1379831) (tháng 4/2026, mô hình cũ hơn): giữ được mặt và áo, nhưng cỡ người thay đổi giữa các khung và hay nhầm chân.

## AI miễn phí trên máy Mac

Máy: M2 Pro, 16 nhân đồ họa, 32 GB bộ nhớ, còn trống 35 GB ổ đĩa (đã dùng 92%).

| Mô hình | Quyền dùng ảnh để bán | Trên máy này |
|---|---|---|
| [FLUX.2 klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) | Apache 2.0, được | tải khoảng 16 GB. Máy M1 Max mất [khoảng 32 giây mỗi ảnh 1024](https://lilting.ch/en/articles/flux2-klein-4b-mflux-iris-m1-max); chưa có số đo cho M2 Pro |
| [Anima](https://huggingface.co/circlestone-labs/Anima), chuyên anime | mô hình phi thương mại, nhưng ảnh tạo ra được bán | tải khoảng 5,6 GB |
| [Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511) | Apache 2.0, được | 20 tỷ tham số, quá nặng cho 32 GB nếu không nén |
| Qwen-Image-2.1 | [chỉ cho nghiên cứu](https://www.eesel.ai/blog/qwen-image-2-1) | không dùng |

Chạy được nhưng nên để dự phòng: ổ đĩa gần đầy, máy từng quá tải, và phải thử nhiều mới ra một hình ưng.

## Họa sĩ và studio

| Nguồn | Giá thấy được | Ghi chú |
|---|---|---|
| Họa sĩ Việt nhận vẽ lẻ | chibi toàn thân [250.000 đ](https://nhtneovndcomm.carrd.co/) và [280.000 đ](https://piuuvy01.wixsite.com/piuuvy-commission/copy-of-commission-pricelist) | một hình tĩnh, không ghi ngày. Dùng cho game thường phải thỏa thuận thêm |
| Giá chung của studio | [nhân vật 250 đến 1.500 USD, dựng khớp 200 đến 800, mỗi động tác 100 đến 300, một cảnh 600 đến 2.500](https://pixune.com/blog/game-art-outsourcing-price/) | giá quốc tế do một studio công bố |
| Studio ở Việt Nam | [thường ở mức thấp của khung giá](https://www.gamedevoutsourcing.com/outsourcing/vietnam), không công bố giá | Saigon Dragon Studios và TD Games có ghi làm Spine |

Fastlance, nơi có nhiều bảng giá chibi trên mạng, đã đóng cửa, nên các giá đó không dùng được nữa.

**Nhân lên cho cả game [ước tính]**

- 149 quái, họa sĩ lẻ vẽ mặt trước và mặt sau, Claude làm chuyển động: khoảng 75 đến 104 triệu đồng, theo giá cá nhân ở trên.
- 149 quái, studio làm trọn với 4 động tác: khoảng 127.000 đến 522.000 USD theo khung giá quốc tế.
- 122 nền theo khung giá quốc tế: khoảng 73.000 đến 305.000 USD.
- Chỉ 10 hình quan trọng, họa sĩ lẻ, hai mặt: khoảng 5 đến 7 triệu đồng.

## Bộ hình bán sẵn

- [Animated 2D Monsters (Fantazia)](https://assetstore.unity.com/packages/2d/characters/animated-2d-monsters-fantazia-174782), 109,99 USD: rất gần kiểu Phan tả. **Dùng tốt nhất làm thước đo để Phan nói "đẹp cỡ này".**
- [2D Monsters Pack (Spine)](https://assetstore.unity.com/packages/2d/characters/2d-monsters-pack-spine-127214), 100 USD: viền đậm, dữ tợn, không hợp.
- [Điều khoản Unity Asset Store](https://unity.com/legal/as-terms) cho đưa hình vào sản phẩm bán, với điều kiện hình đó không chiếm phần lớn sản phẩm.

## Chuyển động

| Cách | Ưu | Nhược | Kết luận |
|---|---|---|---|
| **Cắt khớp rồi xuất sẵn thành hình** | mặt và áo giống hệt nhau; client không phải sửa | tư thế xoay hoặc ngã phải vẽ riêng | **chọn** |
| Spine chạy trong game | mượt nhất | [bản Professional 379 USD](https://esotericsoftware.com/spine-purchase), phải thêm thư viện và đổi cách client vẽ | chưa cần |
| DragonBones | miễn phí | [bản cho PixiJS 8 do người ngoài duy trì, công ty gốc có vẻ đã bỏ](https://unpkg.com/dragonbones-pixijs@1.0.5/README.md) | rủi ro |
| AI vẽ từng khung | tự nhiên hơn ở tư thế khó | dễ lệch mặt, lệch cỡ | chỉ dùng cho vài tư thế |

## Có khớp với client không

Có, và không cần sửa mã client. `client-web` đọc một tấm hình và một file JSON (vị trí hình, điểm chân, thứ tự khung). Chỉ cần thay tấm hình và giữ:

- **Số hình, thứ tự khung, điểm chân:** giữ nguyên JSON gốc, đặt hình mới vào đúng ô.
- **Cỡ hiển thị:** vẽ lớn rồi thu về gấp đôi cỡ gốc cho máy tính, bằng cỡ gốc cho điện thoại.
- **Màu:** game xoay màu theo mã. Nấm Xanh trong file là màu lục, vào game mới thành xanh dương. Hình mới phải được đổi ngược về màu trong file, rồi kiểm tra lại trong game.
- **Dung lượng:** ảnh gấp đôi mỗi chiều tốn gấp bốn bộ nhớ đồ họa. Phải đo khi thử.
- **Bản đồ:** AI dễ dời lối đi, nhà, sông. Hình mới phải được chồng lên vùng đi được (`.bin`) trước khi dùng.

## Chi phí cả game theo cách đề xuất [ước tính]

Giả định số ảnh phải tạo, đã tính cả ảnh bỏ:

| Phần | Cách tính | Số ảnh |
|---|---|---|
| Quái trên bản đồ | 149 × 14 | 2.086 |
| NPC | 282 × 5 | 1.410 |
| Nền bản đồ | 122 × 4 | 488 |
| **Tổng** | | **3.984** |

- Mua thẳng qua API: 3.496 hình nhân vật × khoảng 0,11 USD, cộng 488 nền × 0,113 USD, khoảng 440 USD. Nếu phải thử gấp đôi: khoảng 880 USD.
- Qua Scenario: khoảng 8.000 đến 60.000 tín dụng, tức 1,6 đến 12 tháng gói Pro (72 đến 540 USD).
- Bài thử sẽ cho số thật. Đừng mua cho cả game trước đó.

## Bài thử đầu tiên

**Làm gì:** Nấm Xanh, A Vũ và một góc Đông Xuất Vân (1440 × 800, đã cắt sẵn).

| Bước | Việc | Số ảnh tối đa |
|---|---|---|
| 1 | Nấm Xanh và A Vũ: mỗi con 3 phương án một hình | 6 |
| 2 | **Phan chọn.** Không đạt thì dừng ở đây | 0 |
| 3 | Nấm Xanh: mặt sau, ngã, xoay người. A Vũ: hai hình còn lại | 16 |
| 4 | Góc bản đồ, đặt cạnh bản làm nét | 4 |
| 5 | Claude cắt khớp, dựng đủ 20 hình, ghép tấm, đưa vào bản chạy thử | 0 |

Tối đa 26 ảnh.

**Chi phí**

- **Lượt 1, 0 USD thêm:** dùng tài khoản ChatGPT đang đăng nhập trong Codex. Cần Phan đồng ý, và chỉ chạy được nếu đó là gói trả tiền.
- **Lượt 2, 15 USD, chỉ khi lượt 1 không được:** Scenario Starter trả theo tháng. 26 ảnh tốn khoảng 52 đến 390 tín dụng trong 1.500, còn dư để thử nhiều mô hình trên cùng một con.

**Phan chấm thế nào**

Xem ở đúng cỡ trong game, trên nền thật, cạnh hình gốc:

1. Nhìn ba giây có nhận ra đúng con đó không?
2. Có thấy rõ mặt và tính cách riêng không?
3. Có đẹp ngang bộ Fantazia ở trên không?
4. Khi chuyển động, mặt và phụ kiện có giữ nguyên không?
5. Đứng trên bản đồ có hợp không?

Cả năm câu "có" thì làm tiếp trọn Đông Xuất Vân. Câu 1, 2 hoặc 3 "không" thì đổi công cụ. Chỉ câu 4 "không" thì đổi cách làm chuyển động. Hai công cụ đều trượt thì thuê họa sĩ vẽ thử đúng hai con này.

## Kết quả lượt 1 (25/12/2026, chờ Phan chọn)

Tài khoản ChatGPT trong Codex tạo được ảnh. 9 ảnh: A Vũ 3, Nấm Xanh 3, góc Đông Xuất Vân 3. Không ảnh nào hỏng. File ở `~/Documents/mcgame-art/thu-ai/`.

- **Nhân vật:** giữ đúng dáng, hướng nhìn, màu và trang phục của hình gốc. Nền trong suốt sẵn, cỡ 1254 × 1254.
- **Nấm Xanh:** bản 2 và 3 có bóng ở bên trái, ngược hướng sáng đã định; bản 1 đúng.
- **Bản đồ:** chồng vùng đi được lên bản 1 thì đường bao vẫn khớp bằng mắt ở bến, thuyền, bờ nước, bụi cây. Chưa kiểm bản 2, 3 và các bản đồ khác. Đường đất ở vài chỗ bị đổi thành đường đá; bản 1 mất đàn cá.
- **Độ nét bản đồ:** ảnh ra 1536 × 1024 cho vùng 1440 × 960, tức chỉ ngang cỡ gốc. Muốn gấp đôi phải vẽ theo ô hoặc phóng thêm.
- **Chưa thử:** mặt sau, các tư thế khác, chuyển động, đổi màu theo mã, dung lượng.

## Kết quả lượt 2 (25/12/2026, Nấm Xanh và A Vũ đã duyệt 25/12 15:42)

Phan chọn mẫu 1. Thêm 12 ảnh: Nấm Xanh đủ 20 hình, A Vũ đủ 3 hình, cả nền Đông Xuất Vân. Chưa vào game.

- **Tư thế:** một ảnh chứa cả bảng 10 tư thế giữ mặt và màu đồng nhất hơn vẽ từng hình. Khớp khung gốc, co giãn dưới 10%.
- **Màu:** 5 màu nấm trong game đều ra từ một bộ hình, xoay màu như bản gốc.
- **Bản đồ:** 9 ô chồng mép, ghép ra 3840 × 2560, gấp 1,6 lần gốc. Vùng đi được khớp bằng mắt trên cả bản đồ.
- **Dung lượng:** Phan chỉ duyệt khi không nặng hơn bản cũ. Nén AVIF, tính cả lớp che: máy tính 730 KB, điện thoại 662 KB, bản cũ 749 KB. Không cần vẽ lại. Khi chạy, nền 3840 × 2560 chiếm khoảng 39 MB bộ nhớ hình, bản cũ 15 MB; bản điện thoại giữ 15 MB. Nấm bản máy tính 100 KB (đang dùng 149).
- **Còn lại:** hai cảnh thử là cảnh dựng, chưa chạy trong client-web.

## Claude vẫn tự làm

- Làm nét bản đồ, icon, vật nhỏ.
- Viết mô tả và chọn ảnh mẫu cho công cụ tạo ảnh, loại hình lỗi trước khi gửi Phan.
- Tách nền, cắt khớp, dựng khung, đổi màu theo mã, ghép tấm cho máy tính và điện thoại.
- Kiểm tra điểm chân, cỡ, dung lượng, vùng đi được, và chụp trong game.
- **Không** tự vẽ nhân vật, quái, NPC bằng mã nữa.

## Chưa xác nhận được

- Chuyển động và độ đồng nhất giữa các tư thế với hình AI vẽ.
- Tên gói ChatGPT trên máy và hạn mức còn lại.
- Số tín dụng của từng mô hình trên Scenario: chỉ có khung 2 đến 15.
- Trang của Midjourney, Fiverr, VietGigs, Beelancer và CraftPix không mở được lúc tra.
- Studio Việt Nam không công bố giá, muốn biết phải hỏi báo giá.

## Kết quả lượt 3: quái và NPC còn lại của Đông Xuất Vân (25/12, đã duyệt lúc 15:58)

- 10 bộ hình: Thỏ Lưu Manh, Kẻ Lang Thang, Nấm Bướm Hồng (đủ tư thế trước và sau); Thương Nhân Đạo Cụ, Thợ Săn Edward, Nấm Vương, Bang Chủ Răng Cửa, Thỏ Điên Răng Vổ; Hoa Quả, Nấm Tươi. Đàn Cá trong suốt trong bản gốc, không có gì để vẽ.
- Hết 13 ảnh ChatGPT, một ảnh phải vẽ lại vì mô tả sai hướng quay.
- Tổng dung lượng giảm 12%: máy tính 543.610 xuống 476.382 byte, điện thoại 197.734 xuống 174.618 byte. Từng bộ đều không nặng hơn bản đang dùng.
- Mỗi hình quái dùng chung cho nhiều quái khác màu (đã thử đủ màu trong bảng dữ liệu), nên thay một bộ là thay luôn các quái cùng dáng ở bản đồ khác.
- Tệp và cách làm lại: `~/Documents/mcgame-art/dxv-con-lai/README.md`.
- Danh mục hình đã vẽ và nơi dùng lại: [ASSET_CATALOG.md](ASSET_CATALOG.md). Thêm 5 tệp trùng dáng được thay áo mà không vẽ mới.
