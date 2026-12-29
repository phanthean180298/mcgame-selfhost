SET session_replication_role = replica;

--
-- PostgreSQL database dump
--

-- \restrict cA6nyfNyI2hRBEKVYTBS5XRZZzerQ5v2pCGMVQPN6mfwChRGpVg6cpMfWLeatMF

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
-- Data for Name: data_tbl_skill_type; Type: TABLE DATA; Schema: data; Owner: -
--

INSERT INTO "data"."data_tbl_skill_type" ("id", "kid", "name") VALUES
	(1, 1, 'Vật lý cận chiến'),
	(2, 2, 'Vật lý tầm xa (đạn)'),
	(3, 3, 'Sát thương ma pháp trực tiếp'),
	(4, 8, 'Sát thương đạn ma pháp'),
	(5, 5, 'Hồi phục ma pháp'),
	(6, 4, 'Gây trạng thái'),
	(7, 6, 'Xóa trạng thái'),
	(8, 7, 'Sát thương chức năng'),
	(9, 9, 'Hồi phục chức năng'),
	(10, 10, 'Khác (bị động...)'),
	(11, 11, 'Hộ vệ');


--
-- PostgreSQL database dump complete
--

-- \unrestrict cA6nyfNyI2hRBEKVYTBS5XRZZzerQ5v2pCGMVQPN6mfwChRGpVg6cpMfWLeatMF


SET session_replication_role = origin;
