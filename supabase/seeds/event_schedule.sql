-- Hours of the timed events, equal to the ones in internal/domain/eventplan/plan.go. A row that exists is kept.
-- Events without a server behind them have is_built = false and cannot be switched on.
insert into public.event_schedule
    (code, name, activity_id, is_built, days, opens, length_minutes, every_weeks, first_day, stopped_at, min_minutes, max_opens, keeps_day, note, sort_order)
values
    ('world_boss', 'Boss Thế Giới', null, true, '{1,3,5}', '{870}', 30, 1, null, null, 10, 1, false, 'Hydra ở bản đồ 3, từ cấp 50', 1),
    ('arena', 'Võ Đài Đông Huyền', 17, true, '{0}', '{1130}', 70, 1, null, null, 20, 1, true, '10 phút đầu là báo danh, từ cấp 50', 2),
    ('tula', 'Chiến Trường Tula', 44, true, '{6}', '{930}', 150, 1, null, null, 45, 1, true, '30 phút đầu là vào cửa, từ cấp 80', 3),
    ('mirage', 'Ảo Cảnh Tầm Bảo', 38, true, '{0}', '{840}', 90, 2, '2026-12-20', null, 45, 1, true, '30 phút đầu là phòng chờ, từ cấp 50', 4),
    ('gem_plaza', 'Quảng Trường Kỳ Thạch', 41, true, '{0}', '{840}', 90, 2, '2026-12-27', null, 45, 1, true, '20 phút ở đại sảnh, 10 phút vào cửa, tối đa 12 lượt đá', 5),
    ('triple_town', 'Tiêu Trừ Khoái Lạc', 55, true, '{6}', '{750}', 90, 1, null, null, 45, 1, true, '30 phút đầu là vào cửa, nhóm từ 2 người', 6),
    ('demon_hall', 'Chu Ma Điện', null, true, '{0,1,2,3,4,5,6}', '{780}', 60, 1, null, null, 15, 1, true, '5 phút đầu là vào cửa, quái ra ở phút thứ 7, từ cấp 120', 7),
    ('pirates', 'Bảo Vệ Vô Ưu', null, true, '{0,1,2,3,4}', '{1140}', 60, 1, null, null, 10, 1, false, 'Hải tặc ở bảy bản đồ, từ cấp 30', 8),
    ('spirits', 'Ác Linh Hiện Thế', null, true, '{6}', '{1140}', 60, 1, null, null, 10, 1, false, 'Ác Linh ở Cổ Đạo, từ cấp 50', 9),
    ('guild_bandits', 'Cường Đạo Bang Hội', null, true, '{0,1,2,3,4,5,6}', '{720,840,960,1080,1200}', 60, 1, null, null, 15, 8, false, 'Quái công thành: cần 5 bang cấp 3 trở lên', 10),
    ('quiz', 'Đố Vui Có Thưởng', 16, true, '{0,1,2,3,4,5,6}', '{745,1195}', 15, 1, null, null, 15, 8, false, '5 phút đầu là ghi danh, sau đó 20 câu hỏi', 11),
    ('mushrooms', 'Hái Nấm Và Trái Cây', null, true, '{0,2,4,6}', '{900}', 30, 1, null, null, 10, 1, false, '', 12),
    ('secret_passage', 'Mật Đạo Phản Kích Chiến', null, true, '{0,1,2,3,4,5,6}', '{1260}', 60, 1, null, null, 10, 1, false, 'Từ cấp 30. Có Sách Dịch Chuyển Mật Đạo thì vào được ngoài giờ', 13),
    ('treasure_arena', 'Đoạt Bảo Kỳ Binh', null, true, '{6}', '{1140}', 70, 1, null, null, 30, 1, false, '15 phút đầu là vào cửa, từ cấp 40, 10 phút cuối mở rương', 14),
    ('pk_contest', 'Tranh Bá PK', 32, false, '{}', '{}', 0, 1, null, now(), 10, 1, false, 'Chưa có phần server', 20),
    ('expedition', 'Viễn Chinh Vô Ưu', 34, false, '{}', '{}', 0, 1, null, now(), 10, 1, false, 'Chưa có phần server', 21),
    ('cross_server', 'Tranh Bá Liên Server', 31, false, '{}', '{}', 0, 1, null, now(), 10, 1, false, 'Chưa có phần server, cần nhiều server', 22),
    ('bloody_battle', 'Huyết Chiến Cổ Bích', 60, false, '{}', '{}', 0, 1, null, now(), 10, 1, false, 'Chưa có phần server', 23),
    ('pk_team', 'PK 5v5', 76, false, '{}', '{}', 0, 1, null, now(), 10, 1, false, 'Chưa có phần server', 24),
    ('fishing', 'Cuộc Thi Câu Cá', null, false, '{}', '{}', 0, 1, null, now(), 10, 1, false, 'Chỉ có lời giới thiệu của NPC', 25)
on conflict (code) do nothing;
