-- Made by "go run ./cmd/gametexts sql" from docs/database/translations.json.

update "data"."data_tbl_buff" as "d" set "description" = "v"."words"
from (values
  (2329, 'Tăng 5% giới hạn HP, 5% MP của nhân vật'),
  (2330, 'Tăng 10% giới hạn HP, 10% MP của nhân vật'),
  (2331, 'Tăng 15% giới hạn HP, 15% MP của nhân vật'),
  (2332, 'Tăng 5% phòng ngự vật lý và ma pháp của nhân vật'),
  (2333, 'Tăng 7% phòng ngự vật lý và ma pháp của nhân vật'),
  (2334, 'Tăng 10% phòng ngự vật lý và ma pháp của nhân vật'),
  (2335, 'Tăng 5% giới hạn HP của nhân vật'),
  (2336, 'Tăng 10% giới hạn HP của nhân vật'),
  (2338, 'Tăng 10 may mắn cho nhân vật'),
  (2805, 'Nhân vật và pet nhận thêm 3% kinh nghiệm.')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."description" is distinct from "v"."words";

update "data"."data_tbl_buff" as "d" set "name" = "v"."words"
from (values
  (2329, 'Danh Hiệu Đức 1'),
  (2330, 'Danh Hiệu Đức 2'),
  (2331, 'Danh Hiệu Đức 3'),
  (2332, 'Danh Hiệu Đức 4'),
  (2333, 'Danh Hiệu Đức 5'),
  (2334, 'Danh Hiệu Đức 6'),
  (2335, 'Danh Hiệu Đức 7'),
  (2336, 'Danh Hiệu Đức 8'),
  (2338, 'Danh Hiệu Đức 10'),
  (2805, 'Giọng Ca Vàng Ma Lực')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."name" is distinct from "v"."words";

update "data"."data_tbl_creature" as "d" set "msg" = "v"."words"
from (values
  (80, 'Lúc nào ta cũng mong ước mau trưởng thành, không ngờ đến lúc chết mới thực hiện! Haizzz…|Hả? Sao lại lúc cao lúc thấp thế này? >_<'),
  (348, 'Thịt ta không ngon đâu, các anh các chị đừng chọn ta được không?|Ta là chú chim nhỏ xíu xiu, muốn bay mà bay mãi chẳng cao…'),
  (684, 'Nhảy nhót suốt ngày cũng mệt… >_<~'),
  (1152, 'Ta sợ nhất là Khắc Tinh Gà Tây >_<')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."msg" is distinct from "v"."words";

update "data"."data_tbl_guide" as "d" set "prompt_text" = "v"."words"
from (values
  (1, 'Hướng Dẫn Tân Thủ|Chào mừng bạn đến với Vua Pháp Thuật, một thế giới rộng lớn và diệu kỳ. Chúng ta hãy bắt đầu chuyến phiêu lưu này, trước tiên là học cách làm nhiệm vụ. Mỗi nhiệm vụ gồm hai phần là <font color="#FF0000">【Nhận nhiệm vụ】</font> và <font color="#FF0000">【Trả nhiệm vụ】</font>. Bạn có thấy khung vàng trên đầu NPC phía trước không? Dấu đó cho biết NPC này có nhiệm vụ để nhận! Hãy đi đến và nhấp vào NPC để xem các nhiệm vụ có thể nhận nhé!'),
  (2, 'Nhấp vào đây để nhận nhiệm vụ'),
  (3, 'Nhấp vào đây để nhận nhiệm vụ'),
  (7, 'Nhấp vào đây để nhận nhiệm vụ'),
  (8, 'Nhấp vào đây để nhận nhiệm vụ'),
  (12, 'Nhấp vào đây để nhận nhiệm vụ'),
  (13, 'Nhấp vào đây để nhận nhiệm vụ'),
  (17, 'Nhấp vào đây để nhận nhiệm vụ'),
  (18, 'Nhấp vào đây để nhận nhiệm vụ'),
  (22, 'Nhấp vào đây để nhận nhiệm vụ'),
  (23, 'Nhấp vào đây để nhận nhiệm vụ'),
  (27, 'Nhấp vào đây để nhận nhiệm vụ'),
  (28, 'Nhấp vào đây để nhận nhiệm vụ'),
  (32, 'Nhấp vào đây để nhận nhiệm vụ'),
  (4, 'Nhấp vào tên NPC để tự động tìm đường'),
  (9, 'Nhấp vào tên NPC để tự động tìm đường'),
  (14, 'Nhấp vào tên NPC để tự động tìm đường'),
  (19, 'Nhấp vào tên NPC để tự động tìm đường'),
  (24, 'Nhấp vào tên NPC để tự động tìm đường'),
  (29, 'Nhấp vào tên NPC để tự động tìm đường'),
  (37, 'Nhấp vào tên NPC để tự động tìm đường'),
  (5, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (6, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (10, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (11, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (15, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (16, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (20, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (21, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (25, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (26, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (30, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (31, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (34, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (35, 'Nhấp vào đây để hoàn thành nhiệm vụ'),
  (33, 'Nhấp vào đây để tự động đi đến ‘Vân Đài’'),
  (38, 'Hãy nhấp vào đây để chỉnh thiết lập pet trang viên'),
  (39, 'Nhấp vào pet tham gia bảo vệ trang viên'),
  (40, 'Nhấp vào đây để kéo pet vào ‘Danh sách xuất chiến’'),
  (41, 'Nhấp vào đây để thiết lập pet tự động chiến đấu'),
  (42, 'Nhấp vào đây để chọn kỹ năng pet'),
  (43, 'Nhấp vào đây để thêm kỹ năng vào danh sách sử dụng'),
  (44, 'Nhấp vào đây để chọn mục tiêu của kỹ năng này'),
  (45, 'Nhấp vào đây để xác nhận thiết lập'),
  (46, 'Nhấp vào đây để lưu thiết lập')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."prompt_text" is distinct from "v"."words";

update "data"."data_tbl_guide" as "d" set "sc_qname" = "v"."words"
from (values
  (2, 'Bắt Đầu Thực Tập'),
  (3, 'Bắt Đầu Thực Tập'),
  (4, 'Bắt Đầu Thực Tập'),
  (5, 'Bắt Đầu Thực Tập'),
  (6, 'Bắt Đầu Thực Tập'),
  (7, 'Nhận Vũ Khí'),
  (8, 'Nhận Vũ Khí'),
  (9, 'Nhận Vũ Khí'),
  (10, 'Nhận Vũ Khí'),
  (11, 'Nhận Vũ Khí'),
  (12, 'Nhận Trang Bị'),
  (13, 'Nhận Trang Bị'),
  (14, 'Nhận Trang Bị'),
  (15, 'Nhận Trang Bị'),
  (16, 'Nhận Trang Bị'),
  (17, 'Nhận Pet'),
  (18, 'Nhận Pet'),
  (19, 'Nhận Pet'),
  (20, 'Nhận Pet'),
  (21, 'Nhận Pet'),
  (22, 'Gặp Trị An Quan'),
  (23, 'Gặp Trị An Quan'),
  (24, 'Gặp Trị An Quan'),
  (25, 'Gặp Trị An Quan'),
  (26, 'Gặp Trị An Quan'),
  (27, 'Ủy Thác Của Trị An Quan'),
  (28, 'Ủy Thác Của Trị An Quan'),
  (29, 'Ủy Thác Của Trị An Quan'),
  (30, 'Ủy Thác Của Trị An Quan'),
  (31, 'Ủy Thác Của Trị An Quan'),
  (32, 'Đến Vân Đài Luyện Tập'),
  (33, 'Đến Vân Đài Luyện Tập'),
  (34, 'Đến Vân Đài Luyện Tập'),
  (35, 'Đến Vân Đài Luyện Tập')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."sc_qname" is distinct from "v"."words";

update "data"."data_tbl_mineral_template" as "d" set "description" = "v"."words"
from (values
  (1, 'Sinh vật hình thành từ tinh hoa của đá\rtích tụ qua năm tháng'),
  (2, 'Tinh linh của cây cối, từ khi được thuần hóa\rluôn được nuôi trồng'),
  (3, 'Tinh thể mang sức mạnh thần kỳ, chỉ cần\rmột thời gian là kết tinh thành khoáng'),
  (4, 'Loài nhện chỉ có ở Đại Lục Vô Ưu, vải dệt từ tơ\rcủa chúng không thể thiếu trong đời sống'),
  (5, 'Gấu khổng lồ viễn cổ, có bộ lông quý và ấm'),
  (6, 'Nham quái cao cấp, luyện ra được kim loại\rhiếm hơn nham quái thường'),
  (7, 'Tinh thụ cao cấp, cho loại gỗ tốt hơn'),
  (8, 'Minh Trí Tinh Thạch ngưng tụ từ nhiều\rloại tinh thể, lấp lánh chói mắt'),
  (9, 'Nhện tơ cao cấp, tơ dai và chắc hơn,\rthích hợp hơn để chế tạo trang bị'),
  (10, 'Gấu khổng lồ cao cấp, lớp da dai chắc\rtạo nên sức phòng ngự mạnh nhất')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."description" is distinct from "v"."words";

update "data"."data_tbl_npc" as "d" set "on_service_text" = "v"."words"
from (values
  (2279, 'Tiệm ta chuyên bán bảo vật không mua được trong Shop, chỉ nhận Vàng, chỉ bán trong thời gian sự kiện mừng sinh nhật, bỏ lỡ lần này là không còn dịp nào nữa đâu!')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."on_service_text" is distinct from "v"."words";

update "data"."data_tbl_pet_soul" as "d" set "desc" = "v"."words"
from (values
  (741, 'Tăng miễn tử 0.5'),
  (742, 'Tăng miễn tử 1'),
  (743, 'Tăng miễn tử 1.5'),
  (744, 'Tăng miễn tử 2'),
  (745, 'Tăng miễn tử 2.5'),
  (746, 'Tăng miễn tử 3'),
  (747, 'Tăng miễn tử 3.5'),
  (754, 'Tăng miễn tử 3.5'),
  (748, 'Tăng miễn tử 4'),
  (749, 'Tăng miễn tử 4.5'),
  (750, 'Tăng miễn tử 5'),
  (751, 'Tăng miễn tử 0.9'),
  (752, 'Tăng miễn tử 1.8'),
  (753, 'Tăng miễn tử 2.7'),
  (755, 'Tăng miễn tử 4.4'),
  (756, 'Tăng miễn tử 5.2'),
  (757, 'Tăng miễn tử 6'),
  (758, 'Tăng miễn tử 6.8'),
  (759, 'Tăng miễn tử 7.7'),
  (760, 'Tăng miễn tử 8.6')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."desc" is distinct from "v"."words";

update "data"."data_tbl_pet_soul" as "d" set "name" = "v"."words"
from (values
  (741, 'Quy Lai'),
  (742, 'Quy Lai'),
  (743, 'Quy Lai'),
  (744, 'Quy Lai'),
  (745, 'Quy Lai'),
  (746, 'Quy Lai'),
  (747, 'Quy Lai'),
  (748, 'Quy Lai'),
  (749, 'Quy Lai'),
  (750, 'Quy Lai'),
  (751, 'Vĩnh Sinh'),
  (752, 'Vĩnh Sinh'),
  (753, 'Vĩnh Sinh'),
  (754, 'Vĩnh Sinh'),
  (755, 'Vĩnh Sinh'),
  (756, 'Vĩnh Sinh'),
  (757, 'Vĩnh Sinh'),
  (758, 'Vĩnh Sinh'),
  (759, 'Vĩnh Sinh'),
  (760, 'Vĩnh Sinh')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."name" is distinct from "v"."words";

update "data"."data_tbl_quest" as "d" set "a_script_text" = "v"."words"
from (values
  (5094, 'Phần thưởng kinh nghiệm'),
  (5095, 'Phần thưởng kinh nghiệm'),
  (50697, 'Đánh bại Kẻ Phá Phách sẽ nhận được phần thưởng Bánh Ú quý giá!'),
  (50698, 'Phần thưởng: nhiều kinh nghiệm, vật phẩm ngẫu nhiên'),
  (50699, 'Phần thưởng: nhiều kinh nghiệm, vật phẩm ngẫu nhiên'),
  (50700, 'Phần thưởng: nhiều kinh nghiệm, vật phẩm ngẫu nhiên')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."a_script_text" is distinct from "v"."words";

update "data"."data_tbl_quest" as "d" set "complete_text" = "v"."words"
from (values
  (4596, 'Đây là phần thưởng của ngươi'),
  (4597, 'Đây là phần thưởng của ngươi'),
  (5094, 'Đây là phần thưởng của ngươi'),
  (5095, 'Đây là phần thưởng của ngươi'),
  (50300, 'Đây là phần bồi thường của ngươi.'),
  (50301, 'Đây là phần bồi thường của ngươi.')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."complete_text" is distinct from "v"."words";

update "data"."data_tbl_quest" as "d" set "info" = "v"."words"
from (values
  (4596, 'Thu thập đủ 6 chữ “Chúc Mừng Năm Mới Xuân Tiết” để đổi phần thưởng'),
  (4597, 'Thu thập đủ 8 chữ “Chúc Mừng Năm Mới Xuân Tiết Như Ý” để đổi phần thưởng'),
  (5094, 'Thu thập đủ 2 chữ “Chúc Mừng” để đổi phần thưởng'),
  (5095, 'Thu thập đủ 4 chữ “Chúc Mừng Năm Mới” để đổi phần thưởng'),
  (50300, 'Dữ liệu bảng xếp hạng đấu pet gặp sự cố gây bất tiện cho người chơi, chúng tôi vô cùng xin lỗi. Mỗi người chơi từ cấp 35 trở lên có thể đến chỗ ta nhận 600 Kim Phiếu, Ấn Chương Đấu Pet*1, Tinh Hồn Linh Giáp*20, Ngọc Vinh Quang*10, Nguyên Tố Quả Thực*10 làm bồi thường!'),
  (50301, 'Sau khi bảo trì, máy chủ gặp sự cố khiến người chơi không thể đăng nhập, chúng tôi vô cùng xin lỗi. Mỗi người chơi từ cấp 50 trở lên có thể đến chỗ ta nhận 600 Kim Phiếu, Túi Quà Chìa Khóa*3, Thuốc Tinh Lực*5, Kết Tinh Thần Tu*4, Tinh Hồn Linh Giáp*20, Chìa Khóa Khế Ước*2, Nội Đơn Huyền Thú*1, Lông Vũ Chúc Phúc*2 làm bồi thường!'),
  (50313, 'Mang Thiên Không Kiếm của Thủ Vệ Thiên Không Thành giao cho Hộ Vệ Phương Tây, giúp họ có vũ khí mạnh để bảo vệ Thiên Không Thành. '),
  (50314, 'Mang Thiên Không Kiếm của Thủ Vệ Thiên Không Thành giao cho Hộ Vệ Phương Bắc, giúp họ có vũ khí mạnh để bảo vệ Thiên Không Thành. '),
  (50315, 'Mang Thiên Không Kiếm của Thủ Vệ Thiên Không Thành giao cho Hộ Vệ Phương Nam, giúp họ có vũ khí mạnh để bảo vệ Thiên Không Thành. '),
  (50316, 'Mang Thiên Không Kiếm của Thủ Vệ Thiên Không Thành giao cho Hộ Vệ Phương Đông, giúp họ có vũ khí mạnh để bảo vệ Thiên Không Thành. '),
  (50334, 'Muốn đánh bại Ác Ma Thú, ngươi phải chứng minh sức mạnh. Ta không thể để ngươi đi tìm cái chết. Hãy mau đi tiêu diệt ”Su Su Sắt“ và ”Bạo Long Thú“ đi! '),
  (50645, 'Mang Bột Cacao, Sữa Tươi, Bột Matcha giao cho Nhà Hàng Âu Dương, họ sẽ giúp bạn chế biến Socola Matcha!'),
  (50649, 'Mang Bột Cacao, Sữa Tươi, Bột Matcha giao cho Nhà Hàng Âu Dương, họ sẽ giúp bạn chế biến Socola Matcha!'),
  (50646, 'Mang Bột Cacao, Sữa Tươi, Rượu Rum giao cho Nhà Hàng Âu Dương, họ sẽ giúp bạn chế biến Socola Tan Chảy!'),
  (50650, 'Mang Bột Cacao, Sữa Tươi, Rượu Rum giao cho Nhà Hàng Âu Dương, họ sẽ giúp bạn chế biến Socola Tan Chảy!'),
  (50647, 'Mang Bột Cacao, Sữa Tươi, Hạt Dẻ giao cho Nhà Hàng Âu Dương, họ sẽ giúp bạn chế biến Socola Hạt Dẻ!'),
  (50651, 'Mang Bột Cacao, Sữa Tươi, Hạt Dẻ giao cho Nhà Hàng Âu Dương, họ sẽ giúp bạn chế biến Socola Hạt Dẻ!'),
  (50648, 'Mang Bột Cacao, Sữa Tươi, Tinh Dầu Bạc Hà giao cho Nhà Hàng Âu Dương, họ sẽ giúp bạn chế biến Socola Bạc Hà!'),
  (50652, 'Mang Bột Cacao, Sữa Tươi, Tinh Dầu Bạc Hà giao cho Nhà Hàng Âu Dương, họ sẽ giúp bạn chế biến Socola Bạc Hà!'),
  (50654, 'Mang Socola Matcha,Socola Tan Chảy,Socola Hạt Dẻ,Socola Bạc Hà, mỗi loại 10 cái giao cho Sứ Giả Socola là được.'),
  (50655, 'Mang Socola Matcha,Socola Tan Chảy,Socola Hạt Dẻ,Socola Bạc Hà, mỗi loại 5 cái giao cho Sứ Giả Socola là được.'),
  (50697, 'Đánh bại quái vật phá phách Tết Đoan Ngọ.'),
  (50698, 'Giúp Sứ Giả Long Đan đến chỗ Vô Ưu Long Vương ở Tầng 5 Thế Giới Hải Dương lấy 1 【Thân Rồng Lớn】'),
  (50699, 'Giúp Sứ Giả Long Đan đến chỗ Vô Ưu Long Vương ở Tầng 5 Thế Giới Hải Dương lấy 1 【Đuôi Rồng Lớn】'),
  (50700, 'Giúp Sứ Giả Long Đan đến chỗ Vô Ưu Long Vương ở Tầng 5 Thế Giới Hải Dương lấy 1 【Đầu Rồng Lớn】')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."info" is distinct from "v"."words";

update "data"."data_tbl_quest" as "d" set "name" = "v"."words"
from (values
  (4596, '[Chúc Mừng Năm Mới Xuân Tiết] Đổi Phần Thưởng'),
  (4597, '[Chúc Mừng Năm Mới Xuân Tiết Như Ý] Đổi Phần Thưởng'),
  (5094, '[Chúc Mừng] Đổi Phần Thưởng'),
  (5095, '[Chúc Mừng Năm Mới] Đổi Phần Thưởng'),
  (50697, 'Kẻ Phá Phách Đoan Ngọ'),
  (50698, 'Vận Chuyển【Thân Rồng Lớn】'),
  (50699, 'Vận Chuyển【Đuôi Rồng Lớn】'),
  (50700, 'Vận Chuyển【Đầu Rồng Lớn】')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."name" is distinct from "v"."words";

update "data"."data_tbl_quest" as "d" set "qtest" = "v"."words"
from (values
  (50333, 'Chào mừng đến Thế Giới Số. Thế Giới Số đang bị sức mạnh hắc ám của Ác Ma Thú thống trị, ngươi cần thu thập sức mạnh thần thánh để đánh bại nó.')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."qtest" is distinct from "v"."words";

update "data"."data_tbl_quest" as "d" set "start_text" = "v"."words"
from (values
  (2563, 'Các học viên ngày xưa đã để lại những bộ trang bị hoàn mỹ cấp 20, ẩn chứa năng lượng rất lớn. Ta nhận lời ủy thác của họ là phải tìm những học viên xuất sắc nhất để kế thừa những bộ trang bị này. Ngươi là một ứng cử viên xuất sắc nên ta sẽ tặng cho ngươi một bộ, đợi đến khi ngươi đạt cấp 20 thì có thể mặc chúng.'),
  (2564, 'Các học viên ngày xưa đã để lại những bộ trang bị hoàn mỹ cấp 20, ẩn chứa năng lượng rất lớn. Ta nhận lời ủy thác của họ là phải tìm những học viên xuất sắc nhất để kế thừa những bộ trang bị này. Ngươi là một ứng cử viên xuất sắc nên ta sẽ tặng cho ngươi một bộ, đợi đến khi ngươi đạt cấp 20 thì có thể mặc chúng.'),
  (2565, 'Các học viên ngày xưa đã để lại những bộ trang bị hoàn mỹ cấp 20, ẩn chứa năng lượng rất lớn. Ta nhận lời ủy thác của họ là phải tìm những học viên xuất sắc nhất để kế thừa những bộ trang bị này. Ngươi là một ứng cử viên xuất sắc nên ta sẽ tặng cho ngươi một bộ, đợi đến khi ngươi đạt cấp 20 thì có thể mặc chúng.'),
  (2566, 'Các học viên ngày xưa đã để lại những bộ trang bị hoàn mỹ cấp 20, ẩn chứa năng lượng rất lớn. Ta nhận lời ủy thác của họ là phải tìm những học viên xuất sắc nhất để kế thừa những bộ trang bị này. Ngươi là một ứng cử viên xuất sắc nên ta sẽ tặng cho ngươi một bộ, đợi đến khi ngươi đạt cấp 20 thì có thể mặc chúng.'),
  (2567, 'Các học viên ngày xưa đã để lại những bộ trang bị hoàn mỹ cấp 20, ẩn chứa năng lượng rất lớn. Ta nhận lời ủy thác của họ là phải tìm những học viên xuất sắc nhất để kế thừa những bộ trang bị này. Ngươi là một ứng cử viên xuất sắc nên ta sẽ tặng cho ngươi một bộ, đợi đến khi ngươi đạt cấp 20 thì có thể mặc chúng.'),
  (2568, 'Các học viên ngày xưa đã để lại những bộ trang bị hoàn mỹ cấp 20, ẩn chứa năng lượng rất lớn. Ta nhận lời ủy thác của họ là phải tìm những học viên xuất sắc nhất để kế thừa những bộ trang bị này. Ngươi là một ứng cử viên xuất sắc nên ta sẽ tặng cho ngươi một bộ, đợi đến khi ngươi đạt cấp 20 thì có thể mặc chúng.'),
  (2972, 'Gần đây ở Chỉ Phong Cốc bọn Xương Rồng Tinh rất lộng hành, ta đưa ra thông báo này mong các ngươi sẽ giúp sức đến đó tiêu diệt chúng.'),
  (3088, 'Ta đoán chúng muốn dùng Lực Ngũ Hành để giúp Hắc Lĩnh Ác Ma sống lại. Tuy Lực Ngũ Hành rất lớn mạnh, nhưng trong nhân gian chỉ còn có Trầm Hương Mộc, Ảo Trần Thổ và Thần Vận Thủy, tuy số lượng không nhiều nhưng tìm được cũng không khó lắm. Luyện Ngục Hỏa và Cực Kim Huyết đã không xuất hiện mấy trăm năm rồi. Làm sao Hắc Lĩnh Quân Đoàn lại có thể tập hợp đủ những vật này chứ?'),
  (4596, 'Trong thời gian sự kiện, đánh quái có thể rơi ra 8 chữ “Chúc, Mừng, Năm, Mới, Xuân, Tiết, Như, Ý”. Có những chữ này thì có thể đến gặp Sứ Giả Sự Kiện Tết để đổi các loại quà. Mỗi lần đổi càng nhiều chữ khác nhau thì phần thưởng càng cao.'),
  (4597, 'Trong thời gian sự kiện, đánh quái có thể rơi ra 8 chữ “Chúc, Mừng, Năm, Mới, Xuân, Tiết, Như, Ý”. Có những chữ này thì có thể đến gặp Sứ Giả Sự Kiện Tết để đổi các loại quà. Mỗi lần đổi càng nhiều chữ khác nhau thì phần thưởng càng cao.'),
  (5094, 'Trong thời gian sự kiện, đánh quái có thể rơi ra 8 chữ “Chúc, Mừng, Năm, Mới, Xuân, Tiết, Như, Ý”. Có những chữ này thì có thể đến gặp Sứ Giả Sự Kiện Tết để đổi các loại quà. Mỗi lần đổi càng nhiều chữ khác nhau thì phần thưởng càng cao.'),
  (5095, 'Trong thời gian sự kiện, đánh quái có thể rơi ra 8 chữ “Chúc, Mừng, Năm, Mới, Xuân, Tiết, Như, Ý”. Có những chữ này thì có thể đến gặp Sứ Giả Sự Kiện Tết để đổi các loại quà. Mỗi lần đổi càng nhiều chữ khác nhau thì phần thưởng càng cao.'),
  (5399, 'Ta cuối cùng cũng phát hiện năng lượng này là không đủ. Chỉ có ma khí đã được tịnh hóa của chiến ma mới có thể xâm nhập vào. Chẳng trách ma khí cứ tụ trung 1 nơi. Ngươi mau báo cáo cho Vệ Sĩ Tinh Linh biết điều này, và nhờ ông ta tìm ra nguồn gốc của năng lượng này.'),
  (5404, 'Đây không phải là Minh Trí Thạch thật. Theo ta biết, Minh Trí Thạch có thể biến thành tất cả các hình thức khác nhau và tăng sức mạnh dần theo thời gian. Tuy vậy ta tin các ngươi có thể tìm được Minh Trí Thạch thật sự mang lại hòa bình cho Đại Lục Vô Ưu!'),
  (14501, 'Chuyển lời đến cho Tân Thủ Sứ'),
  (50300, 'Chào bạn thân mến! Dữ liệu bảng xếp hạng đấu pet gặp sự cố gây bất tiện cho người chơi, chúng tôi vô cùng xin lỗi!'),
  (50301, 'Chào bạn thân mến! Việc đăng nhập máy chủ gặp sự cố gây bất tiện cho người chơi, chúng tôi vô cùng xin lỗi!'),
  (50313, 'Mang Thiên Không Kiếm của Thủ Vệ Thiên Không Thành giao cho Hộ Vệ Phương Tây, giúp họ có vũ khí mạnh để bảo vệ Thiên Không Thành.'),
  (50314, 'Mang Thiên Không Kiếm của Thủ Vệ Thiên Không Thành giao cho Hộ Vệ Phương Bắc, giúp họ có vũ khí mạnh để bảo vệ Thiên Không Thành.'),
  (50315, 'Mang Thiên Không Kiếm của Thủ Vệ Thiên Không Thành giao cho Hộ Vệ Phương Nam, giúp họ có vũ khí mạnh để bảo vệ Thiên Không Thành.'),
  (50316, 'Mang Thiên Không Kiếm của Thủ Vệ Thiên Không Thành giao cho Hộ Vệ Phương Đông, giúp họ có vũ khí mạnh để bảo vệ Thiên Không Thành.')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."start_text" is distinct from "v"."words";

update "data"."data_tbl_sceneitem_instance" as "d" set "name" = "v"."words"
from (values
  (1691, '')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."name" is distinct from "v"."words";

update "data"."data_tbl_shop" as "d" set "name" = "v"."words"
from (values
  (1, 'Tiệm Trang Bị Xuất Vân Thôn'),
  (2, 'Tiệm Thuốc Xuất Vân Thôn'),
  (3, 'Tiệm Vũ Khí Xuất Vân Thôn'),
  (4, 'Tiệm Tạp Hóa Xuất Vân Thôn'),
  (5, 'Thương Nhân Đạo Cụ 1'),
  (6, 'Thương Nhân Đạo Cụ 2'),
  (7, 'Thương Nhân Đạo Cụ 3'),
  (8, 'Thương Nhân Đạo Cụ 4'),
  (9, 'Thương Nhân Đạo Cụ 5'),
  (10, 'Thương Nhân Đạo Cụ 6'),
  (11, 'Shop Điểm Sự Kiện Lễ Tình Nhân'),
  (12, 'Thương Nhân Đồ Cưới'),
  (13, 'Shop Điểm Sự Kiện Tết'),
  (14, 'Shop Điểm Sự Kiện Tết Nguyên Tiêu'),
  (15, 'Shop Điểm Sự Kiện Lễ Lao Động'),
  (16, 'Shop Điểm Sự Kiện Mùa Hè'),
  (101, 'Shop Điểm Sự Kiện Mùa Hè'),
  (19, 'Tiệm Thuốc Đông Huyền Thành'),
  (20, 'Tiệm Thuốc Tinh Linh Thành'),
  (21, 'Tiệm Thực Phẩm'),
  (22, 'Tiệm Sách Kỹ Năng Liêu Vân'),
  (23, 'Tiệm Trang Bị Đông Huyền Thành'),
  (25, 'Tiệm Vũ Khí Đông Huyền Thành'),
  (27, 'Tiệm Trang Sức Đông Huyền Thành'),
  (28, 'Tiệm Trang Sức Tinh Linh Thành'),
  (54, 'Tiệm Trang Sức Tinh Linh Thành'),
  (32, 'Tiệm Tạp Hóa Đông Huyền Thành'),
  (33, 'Tiệm Sách Kỹ Năng Linh Vũ'),
  (34, 'Tiệm Sách Kỹ Năng Bàn Địa'),
  (35, 'Shop - Quyển Trục'),
  (36, 'Shop - Bảo Thạch'),
  (41, 'Shop - Món Ăn'),
  (43, 'Tiệm Pet Đông Huyền Thành'),
  (44, 'Tiệm Pet Tinh Linh Thành'),
  (45, 'Tiệm Pet Xuất Vân Thôn'),
  (47, 'Tiệm Trang Bị Tiên Lạp Thành'),
  (48, 'Tiệm Trang Bị Tinh Linh Thành'),
  (49, 'Tiệm Trang Bị Bàng Bối Thành'),
  (50, 'Tiệm Vũ Khí Tiên Lạp Thành'),
  (51, 'Tiệm Vũ Khí Tinh Linh Thành'),
  (52, 'Tiệm Vũ Khí Bàng Bối Thành'),
  (53, 'Tiệm Trang Sức Tiên Lạp Thành'),
  (55, 'Tiệm Trang Sức Bàng Bối Thành'),
  (56, 'Tiệm Sách Kỹ Năng Huyền Lâm'),
  (57, 'Tiệm Sách Kỹ Năng Thiên Khung'),
  (58, 'Tiệm Thuốc Bàng Bối Thành'),
  (59, 'Tiệm Thuốc Tiên Lạp Thành'),
  (60, 'Tiệm Tạp Hóa Tiên Lạp Thành'),
  (61, 'Tiệm Tạp Hóa Bàng Bối Thành'),
  (62, 'Tiệm Pet Bàng Bối Thành'),
  (63, 'Tiệm Pet Tiên Lạp Thành'),
  (64, 'Tiệm Tạp Hóa Tinh Linh Thành'),
  (65, 'Shop - Bảo Vật'),
  (66, 'Shop - Nguyên Liệu'),
  (67, 'Shop - Pet'),
  (68, 'Shop Đạo Cụ Nhiệm Vụ'),
  (69, 'Tiệm Sách Kỹ Năng Lưu Hỏa'),
  (70, 'Shop - Điểm'),
  (71, 'Shop Điểm Sự Kiện Giáng Sinh'),
  (72, 'Shop Điểm Sự Kiện Tết Dương Lịch'),
  (73, 'Tiệm Thuốc Quyến Cố Thành'),
  (74, 'Tiệm Vũ Khí Quyến Cố Thành'),
  (75, 'Tiệm Trang Bị Quyến Cố Thành'),
  (76, 'Tiệm Tạp Hóa Quyến Cố Thành'),
  (77, 'Tiệm Pet Quyến Cố Thành'),
  (78, 'Tiệm Thực Phẩm Quyến Cố Thành'),
  (79, 'Shop Mê Cung'),
  (80, 'Khảo Quan Gian Lận'),
  (81, 'Shop - Sách'),
  (82, 'Shop Dụng Cụ Thu Thập'),
  (83, 'Shop Bang Hội'),
  (84, 'Shop Bản Vẽ Đời Sống'),
  (85, 'Shop Đấu Trường'),
  (86, 'Shop Phục Sinh'),
  (87, 'Shop Đôi Cánh'),
  (88, 'Shop - Thời Trang'),
  (89, 'Shop - Vật Phẩm Bay'),
  (90, 'Shop Thi Câu Cá'),
  (91, 'Shop Thất Tịch'),
  (92, 'Shop 11/11'),
  (93, 'Shop Đấu Pet Liên Server'),
  (94, 'Shop Lễ Tạ Ơn'),
  (95, 'Shop Đồ Mừng Tết'),
  (96, 'Shop Tiểu Tinh Linh'),
  (97, 'Shop Tết Đoan Ngọ'),
  (98, 'Shop Điểm Đấu Pet'),
  (99, 'Shop Kim Cương'),
  (102, 'Shop Mê Trận'),
  (103, 'Shop Quốc Khánh'),
  (105, 'Shop Quốc Khánh'),
  (104, 'Shop Thần Bí'),
  (106, 'Shop Đổi Pet'),
  (107, 'Shop Đổi Thưởng WorldCup Brazil'),
  (108, 'Shop Đổi Thưởng WorldCup Brazil'),
  (109, 'Shop Vàng'),
  (110, 'Thương Nhân Hành Không'),
  (111, 'Shop Điểm Lễ Lao Động'),
  (112, 'Shop Mừng Sinh Nhật'),
  (113, 'Shop Tiêu Phí Sinh Nhật'),
  (114, 'Shop Ma Lực Triệu Hồi'),
  (115, 'Shop PK Pet'),
  (116, 'Shop Sự Kiện Ngôi Sao Ma Lực'),
  (133, 'Shop Sự Kiện Ngôi Sao Ma Lực'),
  (117, 'Shop Sự Kiện Lễ Vu Lan'),
  (118, 'Shop Sự Kiện Trung Thu'),
  (119, 'Shop Sự Kiện Quốc Khánh'),
  (120, 'Shop May Mắn Halloween'),
  (121, 'Shop Tết Dương Lịch'),
  (122, 'Shop Tết 2020'),
  (123, 'Shop Pet Mới Ma Lực 2020'),
  (124, 'Shop Valentine Trắng'),
  (125, 'Shop May Mắn Tết Thiếu Nhi'),
  (126, 'Shop Ngôi Sao Ma Lực 2020'),
  (127, 'Shop Điểm Thi Đấu Tiêu Trừ'),
  (128, 'Shop Túi Quà Tiêu Phí Bất Ngờ'),
  (132, 'Shop Túi Quà Tiêu Phí Bất Ngờ'),
  (129, 'Shop Đoan Ngọ 2021'),
  (130, 'Shop Máy Trứng Ma Lực'),
  (131, 'Shop May Mắn Giao Thừa'),
  (134, 'Shop Kho Báu Đại Mạc'),
  (135, 'Shop Hội Du Viên')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."name" is distinct from "v"."words";

update "data"."data_tbl_skill" as "d" set "description" = "v"."words"
from (values
  (2360, 'Kỹ năng lĩnh hội được trong giai đoạn 
 trưởng thành của pet, gây 100 điểm 
 sát thương cơ bản và có xác 
 suất làm mục tiêu rơi vào trạng 
 thái Lưu huyết cấp độ 2, hiệu 
 quả duy trì trong 2 lượt. 
 Hiệu quả lưu huyết: mỗi lượt có 30% 
 giảm 87 điểm HP.'),
  (2361, 'Kỹ năng lĩnh hội được trong giai đoạn 
 trưởng thành của pet, gây 180 điểm 
 sát thương cơ bản và có xác 
 suất làm mục tiêu rơi vào trạng 
 thái Lưu huyết cấp độ 3, hiệu 
 quả duy trì trong 2 lượt. 
 Hiệu quả lưu huyết: mỗi lượt có 30% 
 giảm 108 điểm HP.'),
  (2379, 'Pet vận dụng tự nhiên lực để tiến 
 hành công kích mục tiêu, có thể 
 khiến mục tiêu bị tê liệt. Hiệu 
 quả tê liệt: có thể sử dụng 
 vật phẩm nhưng không thể tấn công 
 và thực hiện các thao tác khác, 
 tỷ lệ tê liệt: 10%, số lượt 
 duy trì: 2 lượt.'),
  (3236, 'Làm 1 mục tiêu trúng độc, 
mỗi lượt mất 1 lượng HP nhất định.'),
  (3696, 'Kỹ năng thành danh của tộc trưởng Bàn 
 Địa Tộc , có uy lực phá 
 sơn trảm nham và tỏa hào quang 
 sáng như ngân hà, gây 55% sát 
 thương vật lí cho mục tiêu đồng 
 thời có tỉ lệ làm choáng mục 
 tiêu nhất định. Khi đánh mục tiêu 
 gần chết sẽ được hồi phục 1 lượng HP.'),
  (3701, 'Kỹ năng thành danh của tộc trưởng Bàn 
 Địa Tộc , có uy lực phá 
 sơn trảm nham và tỏa hào quang 
 sáng như ngân hà, gây 90% sát 
 thương vật lí cho mục tiêu đồng 
 thời có tỉ lệ làm choáng mục 
 tiêu nhất định. Khi đánh mục tiêu 
 gần chết sẽ được hồi phục 1 lượng HP.'),
  (3706, 'Kỹ năng thành danh của tộc trưởng Bàn Địa Tộc , có uy lực phá sơn trảm nham và tỏa hào quang sáng như ngân hà, gây 105% sát thương vật lí cho mục tiêu đồng thời có tỉ lệ làm choáng mục tiêu nhất định. Khi đánh mục tiêu gần chết sẽ được hồi phục 30%.'),
  (3774, 'Giảm 50% HP và MP của bản thân để hồi sinh 
 người yêu và khôi phục 1 lượng HP cho người 
 đó, hiệu quả thay đổi tùy thuộc vào điểm thân 
 mật giữa 2 người (tối đa có thể khôi phục 50% 
 HP của mục tiêu), có thể thăng cấp kỹ năng 
 bằng cách lập nhóm với người yêu 
 rồi đến Anh Vũ Cảnh gặp Cupid.'),
  (3820, 'Mỗi lần tấn công sẽ có 60% xác 
 suất gây choáng váng, khiến đối phương 
 không thể hành động trong lượt đó, 
 rất có hiệu quả trong việc áp 
 chế kẻ địch có tốc độ nhanh, 
 tuy nhiên lượng điểm MP tiêu hao 
 khá nhiều, đồng thời có xác suất tấn công thất bại.'),
  (3821, 'Mỗi lần tấn công sẽ có 70% xác 
 suất gây choáng váng, khiến đối phương 
 không thể hành động trong lượt đó, 
 rất có hiệu quả trong việc áp 
 chế kẻ địch có tốc độ nhanh, 
 tuy nhiên lượng điểm MP tiêu hao 
 khá nhiều, đồng thời có xác suất tấn công thất bại.'),
  (3822, 'Mỗi lần tấn công sẽ có 80% xác 
 suất gây choáng váng, khiến đối phương 
 không thể hành động trong lượt đó, 
 rất có hiệu quả trong việc áp 
 chế kẻ địch có tốc độ nhanh, 
 tuy nhiên lượng điểm MP tiêu hao 
 khá nhiều, đồng thời có xác suất tấn công thất bại.'),
  (4019, 'Tiếng nói của ác ma khiến cho linh 
 hồn của mục tiêu rơi vào trạng 
 thái mệt mỏi, giảm đi khả năng 
 miễn vật lý và ma pháp. (Độ chính 
 xác của pháp thuật trạng thái xấu 
 phụ thuộc vào tỷ lệ cơ bản của kỹ 
 năng và chênh lệch điểm thần của 2 bên)'),
  (4029, 'Tiếng nói của ác ma khiến cho linh 
 hồn của mục tiêu rơi vào trạng 
 thái mệt mỏi, giảm đi khả năng 
 miễn vật lý và ma pháp. (Độ chính 
 xác của pháp thuật trạng thái xấu 
 phụ thuộc vào tỷ lệ cơ bản của kỹ 
 năng và chênh lệch điểm thần của 2 bên)'),
  (4030, 'Tiếng nói của ác ma khiến cho linh 
 hồn của mục tiêu rơi vào trạng 
 thái mệt mỏi, giảm đi khả năng 
 miễn vật lý và ma pháp. (Độ chính 
 xác của pháp thuật trạng thái xấu 
 phụ thuộc vào tỷ lệ cơ bản của kỹ 
 năng và chênh lệch điểm thần của 2 bên)'),
  (4818, 'Tập trung ma lực kết hợp với súng ma pháp 
 trong tay tạo thành viên đạn năng lượng cực mạnh, 
 tấn công kẻ thù, là kỹ năng tấn công cơ bản 
 của Thiên Khung. Tạo 110% sát thương thuộc tính 
 Thủy cho mục tiêu. Có xác suất kích hoạt nguyên tố 
 Hỏa hoặc Quang.'),
  (6377, 'Gây 1.5 lần sát thương ma pháp cho 5 mục tiêu.'),
  (6413, 'Gây 1.5 lần sát thương ma pháp cho 5 mục tiêu.'),
  (6378, 'Gây 1.3 lần sát thương vật lý cho 5 mục tiêu.'),
  (6414, 'Gây 1.3 lần sát thương vật lý cho 5 mục tiêu.'),
  (6379, 'Hạ gục ngay 1 mục tiêu và hồi phục 10% HP'),
  (6381, 'Gây 3 lần sát thương ma pháp cho 1 mục tiêu.'),
  (6382, 'Gây 3 lần sát thương vật lý cho 1 mục tiêu.'),
  (6383, 'Gây 4 lần sát thương vật lý cho 1 mục tiêu.'),
  (6384, 'Gây 4 lần sát thương vật lý cho 1 mục tiêu.'),
  (6415, 'Gây 4 lần sát thương vật lý cho 1 mục tiêu.'),
  (6418, 'Gây 4 lần sát thương vật lý cho 1 mục tiêu.'),
  (6385, 'Ngẫu nhiên tăng miễn giảm sát thương vật lý hoặc ma pháp'),
  (6386, 'Triệu hồi'),
  (6387, 'Hấp thu sát thương vật lý'),
  (6388, 'Hấp thu sát thương ma pháp'),
  (6389, 'Triệu hồi. Khi tiểu quái chết đủ số lượng nhất định sẽ tăng thuộc tính bản thân'),
  (6390, 'Kỹ năng phân thân'),
  (6391, 'Kỹ năng phân thân'),
  (6392, 'Kỹ năng phân thân'),
  (6393, 'Kỹ năng phân thân'),
  (6394, 'Kỹ năng phân thân'),
  (6395, 'Kỹ năng phân thân'),
  (6396, 'Kỹ năng phân thân'),
  (6397, 'Kỹ năng phân thân'),
  (6398, 'Tăng tốc độ và tấn công, có xác suất khiến địch chịu thêm sát thương'),
  (6399, 'Gây 0.5 lần sát thương ma pháp cho 6 mục tiêu.'),
  (6400, 'Gây 4.5 lần sát thương vật lý cho 1 mục tiêu.'),
  (6401, 'Hồi phục HP cho nhiều người 
bằng 220% lực trị liệu.'),
  (6402, 'Gây 2 lần sát thương ma pháp cho 5 mục tiêu.'),
  (6403, 'Âm thanh của trời vây hãm ma quỷ trong vô hình, 
xác suất rất cao khiến mục tiêu ngủ mê'),
  (6404, 'Gây 6 lần sát thương ma pháp cho 1 mục tiêu.'),
  (6405, 'Liên kích 6 lần, mỗi lần gây 100% sát thương vật lý cho 1 mục tiêu, kèm theo debuff'),
  (6406, 'Gây 190% sát thương ma pháp 
cho 4 mục tiêu địch.'),
  (6407, 'Khi bị tấn công sẽ 
phản xạ lại 2 lần sát thương'),
  (6408, 'Gây 150% sát thương ma pháp, 50% xác suất làm giảm tốc độ và tấn công'),
  (6409, 'Gây 150% sát thương ma pháp, 50% xác suất gây phản chiến, khiến địch tấn công đồng đội'),
  (6410, 'Gây 150% sát thương vật lý, 70% xác suất gây trúng độc, mỗi lượt mất 10% HP'),
  (6411, 'Hoán đổi miễn giảm sát thương ma pháp và vật lý, tăng tấn công'),
  (6412, 'Khi 1 mục tiêu bị tước từ 3 trong 5 giác quan 
trở lên thì sẽ chết, nếu không thì vô hiệu.'),
  (6416, 'Gây 4 lần sát thương ma pháp cho 1 mục tiêu.'),
  (6419, 'Gây 4 lần sát thương ma pháp cho 1 mục tiêu.'),
  (6417, 'Gây 150% sát thương ma pháp cho tất cả mục tiêu, 30% xác suất gây hóa đá, hồi 10% HP'),
  (6421, 'Gây 4 lần sát thương vật lý cho mỗi mục tiêu.'),
  (6422, 'Gây 1 lần sát thương ma pháp cho 5 mục tiêu.'),
  (6423, 'Làm 1 mục tiêu trúng độc, mỗi lượt mất 1 lượng HP nhất định.'),
  (6424, 'Sát thương ma pháp quần thể 6*80%'),
  (6425, 'Làm 1 mục tiêu trúng độc, mỗi lượt chịu sát thương cố định'),
  (6426, 'Gây 200% sát thương vật lý cho 1 mục tiêu, có xác suất kèm debuff'),
  (6427, 'Mang theo lực tấn công ma pháp, 
gây 100% sát thương ma pháp cho 5 mục tiêu'),
  (6428, 'Gây 300% sát thương ma pháp cho 1 mục tiêu'),
  (6429, 'Gây 200% sát thương vật lý cho 1 mục tiêu'),
  (6430, 'Gây 100% sát thương vật lý cho 5 mục tiêu'),
  (6431, 'Ảo ảnh phong thần'),
  (6432, 'Những lời yêu đương chỉ nên thì thầm giữa hai người, 
nếu nói ra giữa chốn đông người thì 
người nghe không chết cũng bị thương.'),
  (6433, 'Những lời yêu đương chỉ nên thì thầm giữa hai người, 
nếu nói ra giữa chốn đông người thì 
người nghe không chết cũng bị thương.'),
  (6434, 'Những lời yêu đương chỉ nên thì thầm giữa hai người, 
nếu nói ra giữa chốn đông người thì 
người nghe không chết cũng bị thương.'),
  (6435, 'Những lời yêu đương chỉ nên thì thầm giữa hai người, 
nếu nói ra giữa chốn đông người thì 
người nghe không chết cũng bị thương.'),
  (6437, 'Những lời yêu đương chỉ nên thì thầm giữa hai người, 
nếu nói ra giữa chốn đông người thì 
người nghe không chết cũng bị thương.'),
  (6438, 'Những lời yêu đương chỉ nên thì thầm giữa hai người, 
nếu nói ra giữa chốn đông người thì 
người nghe không chết cũng bị thương.'),
  (6439, 'Những lời yêu đương chỉ nên thì thầm giữa hai người, 
nếu nói ra giữa chốn đông người thì 
người nghe không chết cũng bị thương.'),
  (6436, 'Kỹ năng tấn công quần thể mạnh mẽ của cung Nhân Mã'),
  (6768, 'Giúp 8 đồng đội tăng 30%
 Công VL, 7% XPN'),
  (10201, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 165%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10202, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 175%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10203, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 188%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10204, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 211%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10205, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 234%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10206, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 255%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10207, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 278%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10208, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 312%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10209, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 347%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (10210, 'Tạm thời gia tăng tỷ lệ chính xác và bạo kích. 
 Nếu mục tiêu đang phòng ngự hoặc ở trạng thái 
 debuff thì sẽ tạo sát thương vật lý là 381%. 
 Debuff càng nhiều, sát thương càng cao. 
 Nếu mục tiêu không phòng ngự hoặc không có 
 debuff thì kỹ năng vô hiệu.'),
  (40110, 'Tấn công ma pháp. Gây 250% sát thương hệ Ám. 
 Có tỷ lệ kích hoạt sức mạnh nguyên tố Thủy, Hỏa, Phong, 
 hoặc Địa. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng 
 thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia 
 tăng bạo kích.'),
  (40201, 'Tấn công ma pháp. Gây 70% sát thương hệ Phong vào 
 2 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40202, 'Tấn công ma pháp. Gây 75% sát thương hệ Phong vào 
 2 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40203, 'Tấn công ma pháp. Gây 80% sát thương hệ Phong vào 
 2 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40204, 'Tấn công ma pháp. Gây 90% sát thương hệ Phong vào 
 2 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40205, 'Tấn công ma pháp. Gây 67% sát thương hệ Phong vào 
 3 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40206, 'Tấn công ma pháp. Gây 73% sát thương hệ Phong vào 
 3 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40207, 'Tấn công ma pháp. Gây 80% sát thương hệ Phong vào 
 3 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40208, 'Tấn công ma pháp. Gây 90% sát thương hệ Phong vào 
 3 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40209, 'Tấn công ma pháp. Gây 75% sát thương hệ Phong vào 
 4 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40210, 'Tấn công ma pháp. Gây 83% sát thương hệ Phong vào 
 4 mục tiêu hàng ngang trực diện. Có tỷ lệ kích hoạt 
 sức mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau 
 sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm 
 sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40301, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 63% sát thương hệ Địa vào 3 mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40302, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 70% sát thương hệ Địa vào 3 mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40303, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 55% sát thương hệ Địa vào 4 mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40304, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 60% sát thương hệ Địa vào 4 mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40305, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 52% sát thương hệ Địa vào 5 mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40306, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 56% sát thương hệ Địa vào 5 mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40307, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 60% sát thương hệ Địa vào 5 mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40308, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 66% sát thương hệ Địa vàp 5 mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40309, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 36% sát thương hệ Địa cho tất cả mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40310, 'Vận dụng thánh vật của Đại Địa Thần Điện khơi 
 dậy ma pháp công kích, mang theo uy lực long trời 
lở đất, gây 39% sát thương hệ Địa cho tất cả mục tiêu. 
 Có tỷ lệ kích hoạt sức mạnh của nguyên tố Thủy hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40401, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 70% sát thương hệ Thủy cho 2 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40402, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 75% sát thương hệ Thủy cho 2 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40403, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 80% sát thương hệ Thủy cho 2 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40404, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 90% sát thương hệ Thủy cho 2 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40405, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 67% sát thương hệ Thủy cho 3 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40406, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 73% sát thương hệ Thủy cho 3 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40407, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 80% sát thương hệ Thủy cho 3 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40408, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 90% sát thương hệ Thủy cho 3 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40409, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 75% sát thương hệ Thủy cho 4 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40410, 'Nắm giữ năng lượng Băng giá, tấn công trực diện 
 vào mục tiêu, gây 83% sát thương hệ Thủy cho 4 mục 
 tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa hoặc 
 Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương ứng 
 thì sẽ tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40501, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 70% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40502, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 75% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40509, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 75% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40503, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 80% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40507, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 80% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40504, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 90% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40508, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 90% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40505, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 67% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40506, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 73% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40510, 'Triệu hồi thiên thạch từ vũ trụ giáng xuống mục tiêu, 
 gây 83% sát thương hệ Địa cho mục tiêu. Có tỷ lệ kích 
 hoạt sức mạnh của nguyên tố Thủy hoặc Quang. Nếu 
 lượt sau sử dụng chiêu thức của hệ tương ứng thì sẽ 
 tăng thêm sát thương. Khi kích hoạt chuỗi nguyên tố sẽ tạm thời gia tăng bạo kích.'),
  (40601, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 70% sát thương 
 hệ Hỏa cho 2 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40602, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 75% sát thương 
 hệ Hỏa cho 2 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40603, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 80% sát thương 
 hệ Hỏa cho 2 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40604, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 90% sát thương 
 hệ Hỏa cho 2 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40605, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 67% sát thương 
 hệ Hỏa cho 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40606, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật \n giáng xuống với tốc độ cực nhanh, gây 73% sát thương \n hệ Hỏa cho 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của \n nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu \n thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40607, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 80% sát thương 
 hệ Hỏa cho 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40608, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 90% sát thương 
 hệ Hỏa cho 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40609, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 75% sát thương 
 hệ Hỏa cho 4 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40610, 'Quả cầu lửa khổng lồ mang theo uy lực phép thuật 
 giáng xuống với tốc độ cực nhanh, gây 83% sát thương 
 hệ Hỏa cho 4 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40701, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 63% sát thương hệ Ám 
 vào 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Thủy, Hỏa, Phong hoặc Địa. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40702, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 70% sát thương hệ Ám 
 vào 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Thủy, Hỏa, Phong hoặc Địa. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40703, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 55% sát thương hệ Ám 
 vào 4 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Thủy, Hỏa, Phong hoặc Địa. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40704, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng \n dịch chuyển tinh hà tấn công gây 60% sát thương hệ Ám \n vào 4 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố \n Thủy, Hỏa, Phong hoặc Địa. Nếu lượt sau sử dụng chiêu \n thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40705, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 52% sát thương hệ Quang 
 vào 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Ám. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40706, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 56% sát thương hệ Quang 
 vào 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Ám. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40707, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 60% sát thương hệ Quang 
 vào 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Ám. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40708, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 36% sát thương hệ Ám 
 vào tất cả mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Thủy, Hỏa, Phong hoặc Địa. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40709, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 66% sát thương hệ Quang 
 vào 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Ám. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40710, 'Từ trong Ngũ Tinh Pháp Trận khởi động 1 năng lượng 
 dịch chuyển tinh hà tấn công gây 39% sát thương hệ Quang 
 vào tất cả mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố 
 Ám. Nếu lượt sau sử dụng chiêu 
 thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40801, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 63% sát thương hệ Thủy vào 
 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40802, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 70% sát thương hệ Thủy vào 
 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40803, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 55% sát thương hệ Thủy vào 
 4 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40804, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 60% sát thương hệ Thủy vào 
 4 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40805, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 52% sát thương hệ Thủy vào 
 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40806, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 56% sát thương hệ Thủy vào 
 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40807, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 60% sát thương hệ Thủy vào 
 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40808, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 66% sát thương hệ Thủy vào 
 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40809, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 36% sát thương hệ Thủy vào 
 tất cả mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40810, 'Tiếng gào thét của thần biển bộc phát trong cùng 1 lúc, 
 rung chuyển cả thế giới, gây 39% sát thương hệ Thủy vào 
 tất cả mục tiêu. Có tỷ lệ kích hoạt sức mạnh của nguyên tố Hỏa 
 hoặc Quang. Nếu lượt sau sử dụng chiêu thức của hệ tương 
 ứng thì sẽ tăng thêm sát thương.'),
  (40901, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 63% sát 
 thương hệ Phong vào 3 mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40902, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 70% sát 
 thương hệ Phong vào 3 mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40903, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 55% sát 
 thương hệ Phong vào 4 mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40904, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 60% sát 
 thương hệ Phong vào 4 mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40905, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 52% sát 
 thương hệ Phong vào 5 mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40906, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 56% sát 
 thương hệ Phong vào 5 mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40907, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 60% sát 
 thương hệ Phong vào 5 mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40908, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 66% sát 
 thương hệ Phong vào 5 mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40909, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 36% sát 
 thương hệ Phong vào tất cả mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (40910, 'Xạ thủ điêu luyện với năng lực hiểu rõ thiên nhiên 
 có thể biến hóa trạng thái của mây mưa, gây 39% sát 
 thương hệ Phong vào tất cả mục tiêu. Có tỷ lệ kích hoạt sức 
 mạnh của nguyên tố Địa hoặc Quang. Nếu lượt sau sử 
 dụng chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41001, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 63% sát thương hệ 
 Hỏa cho 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41002, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 70% sát thương hệ 
 Hỏa cho 3 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41003, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 55% sát thương hệ 
 Hỏa cho 4 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41004, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 60% sát thương hệ 
 Hỏa cho 4 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41005, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 52% sát thương hệ 
 Hỏa cho 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41006, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 56% sát thương hệ 
 Hỏa cho 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41007, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 60% sát thương hệ 
 Hỏa cho 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41008, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 66% sát thương hệ 
 Hỏa cho 5 mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41009, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 36% sát thương hệ 
 Hỏa cho tất cả mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.'),
  (41010, 'Triệu hồi hỏa tinh linh tạo thành cột lửa khổng lồ 
 bao vây mọi vật xung quanh. Gây 39% sát thương hệ 
 Hỏa cho tất cả mục tiêu. Có tỷ lệ kích hoạt sức mạnh của 
 nguyên tố Phong hoặc Quang. Nếu lượt sau sử dụng 
 chiêu thức của hệ tương ứng thì sẽ tăng thêm sát thương.')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."description" is distinct from "v"."words";

update "data"."data_tbl_skill" as "d" set "info" = "v"."words"
from (values
  (2124, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2125, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2126, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2127, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2128, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2129, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2130, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2131, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2132, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (2133, '(Chịu ảnh hưởng từ nhanh nhẹn của bản thân và thể lực của pet)'),
  (4012, 'Triệu hồi hàng loạt Ngô Cường'),
  (4956, 'Bầy cá cấp 1 ở 【Lê Dương Bắc】, câu được 【Cá Bống】 và 【Cá Chạch】\rBầy cá cấp 2 ở 【Lê Dương Bắc】, câu được 【Cá Trê】 và 【Lươn】\rBầy cá cấp 3 ở 【Lê Dương Bắc】, câu được 【Cá Đổng Quéo】 và 【Cá Bơn】\rBầy cá cấp 4 ở 【Lê Dương Bắc】, câu được 【Cá Trích】 và 【Cá Hồi】')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."info" is distinct from "v"."words";

update "data"."data_tbl_skill_kind" as "d" set "name" = "v"."words"
from (values
  (1, 'Kỹ năng chủ động'),
  (2, 'Kỹ năng bị động'),
  (3, 'Kỹ năng buff'),
  (4, 'Kỹ năng chức năng')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."name" is distinct from "v"."words";

update "data"."data_tbl_skill_type" as "d" set "name" = "v"."words"
from (values
  (1, 'Vật lý cận chiến'),
  (2, 'Vật lý tầm xa (đạn)'),
  (3, 'Sát thương ma pháp trực tiếp'),
  (4, 'Sát thương đạn ma pháp'),
  (5, 'Hồi phục ma pháp'),
  (6, 'Gây trạng thái'),
  (7, 'Xóa trạng thái'),
  (8, 'Sát thương chức năng'),
  (9, 'Hồi phục chức năng'),
  (10, 'Khác (bị động...)'),
  (11, 'Hộ vệ')
) as "v" ("id", "words")
where "d"."id" = "v"."id" and "d"."name" is distinct from "v"."words";

