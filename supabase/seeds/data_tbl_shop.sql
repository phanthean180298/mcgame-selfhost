SET session_replication_role = replica;

--
-- PostgreSQL database dump
--

-- \restrict ztipcwhhVoknMkTUikEXwYckAaHTAHi2Om1UKYgbf8mjRcc4lgzpITnKAuL9sCv

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: data_tbl_shop; Type: TABLE DATA; Schema: data; Owner: -
--

INSERT INTO "data"."data_tbl_shop" ("id", "name", "type") VALUES
	(1, 'Tiệm Trang Bị Xuất Vân Thôn', 1),
	(2, 'Tiệm Thuốc Xuất Vân Thôn', 1),
	(3, 'Tiệm Vũ Khí Xuất Vân Thôn', 1),
	(4, 'Tiệm Tạp Hóa Xuất Vân Thôn', 1),
	(6, 'Thương Nhân Đạo Cụ 2', 1),
	(19, 'Tiệm Thuốc Đông Huyền Thành', 1),
	(20, 'Tiệm Thuốc Tinh Linh Thành', 1),
	(21, 'Tiệm Thực Phẩm', 1),
	(22, 'Tiệm Sách Kỹ Năng Liêu Vân', 1),
	(23, 'Tiệm Trang Bị Đông Huyền Thành', 1),
	(25, 'Tiệm Vũ Khí Đông Huyền Thành', 1),
	(27, 'Tiệm Trang Sức Đông Huyền Thành', 1),
	(28, 'Tiệm Trang Sức Tinh Linh Thành', 1),
	(32, 'Tiệm Tạp Hóa Đông Huyền Thành', 1),
	(33, 'Tiệm Sách Kỹ Năng Linh Vũ', 1),
	(34, 'Tiệm Sách Kỹ Năng Bàn Địa', 1),
	(35, 'Shop - Quyển Trục', 1),
	(36, 'Shop - Bảo Thạch', 1),
	(41, 'Shop - Món Ăn', 1),
	(43, 'Tiệm Pet Đông Huyền Thành', 1),
	(44, 'Tiệm Pet Tinh Linh Thành', 1),
	(45, 'Tiệm Pet Xuất Vân Thôn', 1),
	(47, 'Tiệm Trang Bị Tiên Lạp Thành', 1),
	(48, 'Tiệm Trang Bị Tinh Linh Thành', 1),
	(49, 'Tiệm Trang Bị Bàng Bối Thành', 1),
	(50, 'Tiệm Vũ Khí Tiên Lạp Thành', 1),
	(51, 'Tiệm Vũ Khí Tinh Linh Thành', 1),
	(52, 'Tiệm Vũ Khí Bàng Bối Thành', 1),
	(53, 'Tiệm Trang Sức Tiên Lạp Thành', 1),
	(54, 'Tiệm Trang Sức Tinh Linh Thành', 1),
	(55, 'Tiệm Trang Sức Bàng Bối Thành', 1),
	(56, 'Tiệm Sách Kỹ Năng Huyền Lâm', 1),
	(57, 'Tiệm Sách Kỹ Năng Thiên Khung', 1),
	(58, 'Tiệm Thuốc Bàng Bối Thành', 1),
	(59, 'Tiệm Thuốc Tiên Lạp Thành', 1),
	(60, 'Tiệm Tạp Hóa Tiên Lạp Thành', 1),
	(61, 'Tiệm Tạp Hóa Bàng Bối Thành', 1),
	(62, 'Tiệm Pet Bàng Bối Thành', 1),
	(63, 'Tiệm Pet Tiên Lạp Thành', 1),
	(64, 'Tiệm Tạp Hóa Tinh Linh Thành', 1),
	(65, 'Shop - Bảo Vật', 1),
	(66, 'Shop - Nguyên Liệu', 1),
	(67, 'Shop - Pet', 1),
	(68, 'Shop Đạo Cụ Nhiệm Vụ', 1),
	(69, 'Tiệm Sách Kỹ Năng Lưu Hỏa', 1),
	(11, 'Shop Điểm Sự Kiện Lễ Tình Nhân', 2),
	(7, 'Thương Nhân Đạo Cụ 3', 1),
	(8, 'Thương Nhân Đạo Cụ 4', 1),
	(9, 'Thương Nhân Đạo Cụ 5', 1),
	(10, 'Thương Nhân Đạo Cụ 6', 1),
	(5, 'Thương Nhân Đạo Cụ 1', 1),
	(70, 'Shop - Điểm', 1),
	(73, 'Tiệm Thuốc Quyến Cố Thành', 1),
	(74, 'Tiệm Vũ Khí Quyến Cố Thành', 1),
	(75, 'Tiệm Trang Bị Quyến Cố Thành', 1),
	(76, 'Tiệm Tạp Hóa Quyến Cố Thành', 1),
	(77, 'Tiệm Pet Quyến Cố Thành', 1),
	(78, 'Tiệm Thực Phẩm Quyến Cố Thành', 1),
	(79, 'Shop Mê Cung', 1),
	(80, 'Khảo Quan Gian Lận', 1),
	(81, 'Shop - Sách', 1),
	(82, 'Shop Dụng Cụ Thu Thập', 1),
	(83, 'Shop Bang Hội', 2),
	(84, 'Shop Bản Vẽ Đời Sống', 1),
	(85, 'Shop Đấu Trường', 2),
	(71, 'Shop Điểm Sự Kiện Giáng Sinh', 2),
	(72, 'Shop Điểm Sự Kiện Tết Dương Lịch', 2),
	(12, 'Thương Nhân Đồ Cưới', 1),
	(13, 'Shop Điểm Sự Kiện Tết', 2),
	(14, 'Shop Điểm Sự Kiện Tết Nguyên Tiêu', 2),
	(15, 'Shop Điểm Sự Kiện Lễ Lao Động', 2),
	(86, 'Shop Phục Sinh', 1),
	(87, 'Shop Đôi Cánh', 1),
	(88, 'Shop - Thời Trang', 1),
	(89, 'Shop - Vật Phẩm Bay', 1),
	(90, 'Shop Thi Câu Cá', 2),
	(91, 'Shop Thất Tịch', 2),
	(16, 'Shop Điểm Sự Kiện Mùa Hè', 2),
	(92, 'Shop 11/11', 2),
	(93, 'Shop Đấu Pet Liên Server', 2),
	(94, 'Shop Lễ Tạ Ơn', 1),
	(95, 'Shop Đồ Mừng Tết', 1),
	(96, 'Shop Tiểu Tinh Linh', 1),
	(97, 'Shop Tết Đoan Ngọ', 1),
	(98, 'Shop Điểm Đấu Pet', 2),
	(99, 'Shop Kim Cương', 1),
	(101, 'Shop Điểm Sự Kiện Mùa Hè', 2),
	(102, 'Shop Mê Trận', 1),
	(103, 'Shop Quốc Khánh', 2),
	(104, 'Shop Thần Bí', 1),
	(105, 'Shop Quốc Khánh', 2),
	(106, 'Shop Đổi Pet', 2),
	(107, 'Shop Đổi Thưởng WorldCup Brazil', 2),
	(108, 'Shop Đổi Thưởng WorldCup Brazil', 2),
	(109, 'Shop Vàng', 1),
	(110, 'Thương Nhân Hành Không', 1),
	(111, 'Shop Điểm Lễ Lao Động', 2),
	(112, 'Shop Mừng Sinh Nhật', 2),
	(113, 'Shop Tiêu Phí Sinh Nhật', 2),
	(114, 'Shop Ma Lực Triệu Hồi', 2),
	(115, 'Shop PK Pet', 2),
	(116, 'Shop Sự Kiện Ngôi Sao Ma Lực', 2),
	(117, 'Shop Sự Kiện Lễ Vu Lan', 1),
	(118, 'Shop Sự Kiện Trung Thu', 1),
	(119, 'Shop Sự Kiện Quốc Khánh', 2),
	(120, 'Shop May Mắn Halloween', 1),
	(121, 'Shop Tết Dương Lịch', 2),
	(122, 'Shop Tết 2020', 2),
	(123, 'Shop Pet Mới Ma Lực 2020', 1),
	(124, 'Shop Valentine Trắng', 1),
	(125, 'Shop May Mắn Tết Thiếu Nhi', 2),
	(126, 'Shop Ngôi Sao Ma Lực 2020', 2),
	(127, 'Shop Điểm Thi Đấu Tiêu Trừ', 2),
	(128, 'Shop Túi Quà Tiêu Phí Bất Ngờ', 2),
	(129, 'Shop Đoan Ngọ 2021', 1),
	(130, 'Shop Máy Trứng Ma Lực', 1),
	(131, 'Shop May Mắn Giao Thừa', 2),
	(132, 'Shop Túi Quà Tiêu Phí Bất Ngờ', 2),
	(133, 'Shop Sự Kiện Ngôi Sao Ma Lực', 2),
	(134, 'Shop Kho Báu Đại Mạc', 2),
	(135, 'Shop Hội Du Viên', 2),
	(136, 'Shop Hoang Thú', 2),
	(137, 'Shop Sách Bắt Lag', 1),
	(138, 'Shop Món Ăn Tăng Chỉ Số', 1);


--
-- PostgreSQL database dump complete
--

-- \unrestrict ztipcwhhVoknMkTUikEXwYckAaHTAHi2Om1UKYgbf8mjRcc4lgzpITnKAuL9sCv


SET session_replication_role = origin;
