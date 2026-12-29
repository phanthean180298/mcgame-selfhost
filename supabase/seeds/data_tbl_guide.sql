SET session_replication_role = replica;

--
-- PostgreSQL database dump
--

-- \restrict ocX3l5M19MuLlhlxtfRkH6112edc0yYpj60gqgdyp4L73eWpvyYAs1AKBnKqnVZ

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
-- Data for Name: data_tbl_guide; Type: TABLE DATA; Schema: data; Owner: -
--

INSERT INTO "data"."data_tbl_guide" ("id", "find_npc_id", "finish_type", "level", "mouse_x", "mouse_y", "prompt_text", "prompt_type", "reference", "sc_npcid", "sc_other_id", "sc_pid", "sc_qname", "type") VALUES
	(1, 240, 9, 5, 0, 0, 'Hướng Dẫn Tân Thủ|Chào mừng bạn đến với Vua Pháp Thuật, một thế giới rộng lớn và diệu kỳ. Chúng ta hãy bắt đầu chuyến phiêu lưu này, trước tiên là học cách làm nhiệm vụ. Mỗi nhiệm vụ gồm hai phần là <font color="#FF0000">【Nhận nhiệm vụ】</font> và <font color="#FF0000">【Trả nhiệm vụ】</font>. Bạn có thấy khung vàng trên đầu NPC phía trước không? Dấu đó cho biết NPC này có nhiệm vụ để nhận! Hãy đi đến và nhấp vào NPC để xem các nhiệm vụ có thể nhận nhé!', 1, -1, -1, 1, 31, NULL, 9),
	(2, -1, -1, 10, 40, 270, 'Nhấp vào đây để nhận nhiệm vụ', 0, 530, 240, -1, 530, 'Bắt Đầu Thực Tập', 0),
	(3, -1, -1, 10, 60, 353, 'Nhấp vào đây để nhận nhiệm vụ', 0, 280, 240, -1, 280, 'Bắt Đầu Thực Tập', 0),
	(5, -1, -1, 10, 40, 270, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 530, 231, -1, 530, 'Bắt Đầu Thực Tập', 0),
	(6, -1, -1, 10, 50, 353, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 280, 231, -1, 280, 'Bắt Đầu Thực Tập', 0),
	(7, -1, -1, 10, 40, 270, 'Nhấp vào đây để nhận nhiệm vụ', 0, 530, 231, -1, 530, 'Nhận Vũ Khí', 0),
	(8, -1, -1, 10, 60, 353, 'Nhấp vào đây để nhận nhiệm vụ', 0, 280, 231, -1, 280, 'Nhận Vũ Khí', 0),
	(12, -1, -1, 10, 40, 270, 'Nhấp vào đây để nhận nhiệm vụ', 0, 530, 232, -1, 530, 'Nhận Trang Bị', 0),
	(9, -1, -1, 10, -40, 63, 'Nhấp vào tên NPC để tự động tìm đường', 0, 2100, -1, -1, 2100, 'Nhận Vũ Khí', 0),
	(10, -1, -1, 10, 40, 270, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 530, 232, -1, 530, 'Nhận Vũ Khí', 0),
	(11, -1, -1, 10, 60, 353, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 280, 232, -1, 280, 'Nhận Vũ Khí', 0),
	(13, -1, -1, 10, 60, 353, 'Nhấp vào đây để nhận nhiệm vụ', 0, 280, 232, -1, 280, 'Nhận Trang Bị', 0),
	(14, -1, -1, 10, -40, 63, 'Nhấp vào tên NPC để tự động tìm đường', 0, 2100, -1, -1, 2100, 'Nhận Trang Bị', 0),
	(15, -1, -1, 10, 40, 270, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 530, 238, -1, 530, 'Nhận Trang Bị', 0),
	(16, -1, -1, 10, 60, 353, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 280, 238, -1, 280, 'Nhận Trang Bị', 0),
	(4, -1, -1, 10, -40, 63, 'Nhấp vào tên NPC để tự động tìm đường', 0, 2100, -1, -1, 2100, 'Bắt Đầu Thực Tập', 0),
	(17, -1, -1, 10, 40, 270, 'Nhấp vào đây để nhận nhiệm vụ', 0, 530, 238, -1, 530, 'Nhận Pet', 0),
	(18, -1, -1, 10, 60, 353, 'Nhấp vào đây để nhận nhiệm vụ', 0, 280, 238, -1, 280, 'Nhận Pet', 0),
	(19, -1, -1, 10, -40, 63, 'Nhấp vào tên NPC để tự động tìm đường', 0, 2100, -1, -1, 2100, 'Nhận Pet', 0),
	(20, -1, -1, 10, 40, 270, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 530, 237, -1, 530, 'Nhận Pet', 0),
	(21, -1, -1, 10, 60, 353, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 280, 237, -1, 280, 'Nhận Pet', 0),
	(22, -1, -1, 10, 40, 270, 'Nhấp vào đây để nhận nhiệm vụ', 0, 530, 237, -1, 530, 'Gặp Trị An Quan', 0),
	(23, -1, -1, 10, 60, 353, 'Nhấp vào đây để nhận nhiệm vụ', 0, 280, 237, -1, 280, 'Gặp Trị An Quan', 0),
	(24, -1, -1, 10, -40, 63, 'Nhấp vào tên NPC để tự động tìm đường', 0, 2100, -1, -1, 2100, 'Gặp Trị An Quan', 0),
	(25, -1, -1, 10, 40, 270, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 530, 455, -1, 530, 'Gặp Trị An Quan', 0),
	(26, -1, -1, 10, 60, 353, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 280, 455, -1, 280, 'Gặp Trị An Quan', 0),
	(27, -1, -1, 10, 40, 270, 'Nhấp vào đây để nhận nhiệm vụ', 0, 530, 455, -1, 530, 'Ủy Thác Của Trị An Quan', 0),
	(28, -1, -1, 10, 60, 353, 'Nhấp vào đây để nhận nhiệm vụ', 0, 280, 455, -1, 280, 'Ủy Thác Của Trị An Quan', 0),
	(29, -1, -1, 10, -40, 63, 'Nhấp vào tên NPC để tự động tìm đường', 0, 2100, -1, -1, 2100, 'Ủy Thác Của Trị An Quan', 0),
	(30, -1, -1, 10, 40, 270, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 530, 239, -1, 530, 'Ủy Thác Của Trị An Quan', 0),
	(31, -1, -1, 10, 60, 353, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 280, 239, -1, 280, 'Ủy Thác Của Trị An Quan', 0),
	(32, -1, -1, 10, 40, 270, 'Nhấp vào đây để nhận nhiệm vụ', 0, 530, 239, -1, 530, 'Đến Vân Đài Luyện Tập', 0),
	(33, -1, -1, 10, 60, 353, 'Nhấp vào đây để tự động đi đến ‘Vân Đài’', 0, 280, 239, -1, 280, 'Đến Vân Đài Luyện Tập', 0),
	(37, -1, 11, 5, -40, 63, 'Nhấp vào tên NPC để tự động tìm đường', 0, 2100, -1, 3, -1, NULL, 11),
	(34, -1, -1, 10, 40, 270, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 530, 430, -1, 530, 'Đến Vân Đài Luyện Tập', 0),
	(35, -1, 0, 10, 60, 353, 'Nhấp vào đây để hoàn thành nhiệm vụ', 0, 280, 430, -1, 280, 'Đến Vân Đài Luyện Tập', 0),
	(38, -1, -1, 150, 600, 100, 'Hãy nhấp vào đây để chỉnh thiết lập pet trang viên', 0, 801, -1, -1, 801, NULL, 2),
	(39, -1, -1, 150, 42, 15, 'Nhấp vào pet tham gia bảo vệ trang viên', 0, 831, -1, -1, 831, NULL, 2),
	(40, -1, -1, 150, 270, 170, 'Nhấp vào đây để kéo pet vào ‘Danh sách xuất chiến’', 0, 831, -1, 1, 831, NULL, 2),
	(41, -1, -1, 150, 270, 200, 'Nhấp vào đây để thiết lập pet tự động chiến đấu', 0, 831, -1, 2, 831, NULL, 2),
	(42, -1, -1, 150, 20, 0, 'Nhấp vào đây để chọn kỹ năng pet', 0, 830, -1, -1, 830, NULL, 2),
	(43, -1, -1, 150, 180, 155, 'Nhấp vào đây để thêm kỹ năng vào danh sách sử dụng', 0, 830, -1, 1, 830, NULL, 2),
	(44, -1, -1, 150, 280, 20, 'Nhấp vào đây để chọn mục tiêu của kỹ năng này', 0, 830, -1, 2, 830, NULL, 2),
	(45, -1, -1, 150, 355, 300, 'Nhấp vào đây để xác nhận thiết lập', 0, 830, -1, 3, 830, NULL, 2),
	(46, -1, -1, 150, 330, 250, 'Nhấp vào đây để lưu thiết lập', 0, 831, -1, 4, 830, NULL, 2),
	(47, -1, 2, 200, 0, 0, NULL, 0, -1, -1, 4, 830, NULL, 2);


--
-- PostgreSQL database dump complete
--

-- \unrestrict ocX3l5M19MuLlhlxtfRkH6112edc0yYpj60gqgdyp4L73eWpvyYAs1AKBnKqnVZ


SET session_replication_role = origin;
