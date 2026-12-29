SET session_replication_role = replica;

--
-- PostgreSQL database dump
--

-- \restrict yfG8FIhotxedxMr1GmCg20qBygNYchIhPac7aqH9kfvymFbhNTzajXMu18EtWQm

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
-- Data for Name: data_tbl_mineral_template; Type: TABLE DATA; Schema: data; Owner: -
--

INSERT INTO "data"."data_tbl_mineral_template" ("id", "act_pnt", "color_code", "description", "icon_code", "money", "name", "num", "res_code1", "res_code2", "tid", "time") VALUES
	(9, 100, 180, 'Nhện tơ cao cấp, tơ dai và chắc hơn,\rthích hợp hơn để chế tạo trang bị', 3060090000202, 10000, 'Nhện Tơ Hiếm', 50, 2060090000202, 2060090000203, 26, 60),
	(8, 100, 180, 'Minh Trí Tinh Thạch ngưng tụ từ nhiều\rloại tinh thể, lấp lánh chói mắt', 3060090000200, 10000, 'Tinh Quái Hiếm', 50, 2060090000200, 2060090000201, 23, 60),
	(7, 100, 180, 'Tinh thụ cao cấp, cho loại gỗ tốt hơn', 3060090000198, 10000, 'Tinh Thụ Hiếm', 50, 2060090000198, 2060090000199, 21, 60),
	(6, 100, 180, 'Nham quái cao cấp, luyện ra được kim loại\rhiếm hơn nham quái thường', 3060090000196, 10000, 'Nham Quái Hiếm', 50, 2060090000196, 2060090000197, 24, 60),
	(5, 100, 0, 'Gấu khổng lồ viễn cổ, có bộ lông quý và ấm', 3060090000204, 10000, 'Cự Hùng Thường', 100, 2060090000204, 2060090000205, 27, 60),
	(4, 100, 0, 'Loài nhện chỉ có ở Đại Lục Vô Ưu, vải dệt từ tơ\rcủa chúng không thể thiếu trong đời sống', 3060090000202, 10000, 'Nhện Tơ Thường', 100, 2060090000202, 2060090000203, 25, 60),
	(3, 100, 0, 'Tinh thể mang sức mạnh thần kỳ, chỉ cần\rmột thời gian là kết tinh thành khoáng', 3060090000200, 10000, 'Tinh Quái Thường', 100, 2060090000200, 2060090000201, 22, 60),
	(2, 100, 0, 'Tinh linh của cây cối, từ khi được thuần hóa\rluôn được nuôi trồng', 3060090000198, 10000, 'Tinh Thụ Thường', 100, 2060090000198, 2060090000199, 18, 60),
	(1, 100, 0, 'Sinh vật hình thành từ tinh hoa của đá\rtích tụ qua năm tháng', 3060090000196, 10000, 'Nham Quái Thường', 100, 2060090000196, 2060090000197, 7, 60),
	(10, 100, 180, 'Gấu khổng lồ cao cấp, lớp da dai chắc\rtạo nên sức phòng ngự mạnh nhất', 3060090000204, 10000, 'Cự Hùng Hiếm', 50, 2060090000204, 2060090000205, 28, 60);


--
-- PostgreSQL database dump complete
--

-- \unrestrict yfG8FIhotxedxMr1GmCg20qBygNYchIhPac7aqH9kfvymFbhNTzajXMu18EtWQm


SET session_replication_role = origin;
