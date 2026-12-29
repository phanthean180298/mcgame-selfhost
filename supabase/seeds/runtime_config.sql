--
-- Seed runtime config tables with sensible defaults.
-- One-time bootstrap; subsequent operator edits flow through the admin dashboard.
-- Idempotent: on conflict do nothing on gateway_config (preserves operator edits),
-- and the key/value helpers leave existing rows untouched (description = coalesce).
--

INSERT INTO "public"."gateway_config" ("id","name","url","max_clients","auction","guild","status","sort_order") VALUES
    (0::smallint, 'Channel 1', 'rtmp://127.0.0.1:1935/line/0', 1000, false, false, 'online', 0::smallint),
    (1::smallint, 'Channel 2', 'rtmp://127.0.0.1:1935/line/1', 1000, false, true,  'online', 1::smallint),
    (2::smallint, 'Channel 3', 'rtmp://127.0.0.1:1935/line/2', 1000, true,  false, 'online', 2::smallint)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "public"."server_settings" ("key","value","description") VALUES
    ('maintenance_mode',    'false'::jsonb, 'Block all logins when true'),
    ('login_enabled',       'true'::jsonb,  'Master login gate'),
    ('announcement_banner', '""'::jsonb,    'Banner shown on login (empty = none)'),
    ('global_max_players',  '1500'::jsonb,  'Players in the game at once; the rest wait in line. 1500 suits 2 CPU cores. 0 means no limit'),
    ('identity_required',   'false'::jsonb, 'Only accounts with a verified name, birth date and phone may play. Must be true before opening to the public'),
    ('minor_daily_minutes', '60'::jsonb,    'Minutes a day for players under 18 (Decree 147/2024). 0 removes the limit'),
    ('age_rating',          '"16+"'::jsonb, 'Age rating shown to players: 18+, 16+, 12+ or 00+. Proposal, to be confirmed with the authority'),
    ('alert_address_accounts', '5'::jsonb,  'Alert when more accounts than this signed in from one address in 24 hours. 0 turns it off'),
    ('alert_long_hours',    '16'::jsonb,    'Hours of play without a rest of 30 minutes that count as a sign of a bot. 0 turns it off'),
    ('alert_bot_score',     '60'::jsonb,    'Points from which a player is reported as a possible bot (even pace 60 to 80, long play 30, same work at one address 30). 0 turns it off')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "public"."game_tuning" ("key","value","category","description") VALUES
    ('exp_multiplier',             '1.0'::jsonb,  'rates',    'EXP gain multiplier'),
    ('drop_multiplier',            '1.0'::jsonb,  'rates',    'Item drop rate multiplier'),
    ('gold_multiplier',            '1.0'::jsonb,  'rates',    'Gold drop multiplier'),
    ('manor_level_weights',        '[7000, 2000, 700, 250, 45, 5]'::jsonb, 'rates', 'Weights of material levels 1 to 6 for ore on the maps and manor harvests, 10000 in all. Edited on the page of gathering'),
    ('schedule_boss_enabled',      'true'::jsonb, 'events',   'Scheduled world boss spawner'),
    ('schedule_boss_tick_seconds', '30'::jsonb,   'events',   'Tick interval in seconds'),
    ('handbook_boss_daily',        '4'::jsonb,    'events',   'Sổ Tay Ma Thú: lượt đánh mỗi ngày với từng con'),
    ('handbook_total_daily',       '32'::jsonb,   'events',   'Sổ Tay Ma Thú: tổng lượt đánh mỗi ngày của một người, chưa tính phần VIP cộng thêm'),
    ('feature_pk_enabled',         'true'::jsonb, 'features', 'Enable open PK'),
    ('feature_marriage_enabled',   'true'::jsonb, 'features', 'Enable marriage system'),
    ('feature_trade_enabled',         'false'::jsonb, 'features', 'Direct trade between players. Off until a lawyer confirms Decree 147, article 57(5)'),
    ('feature_auction_enabled',       'false'::jsonb, 'features', 'Auction between players. Off until a lawyer confirms Decree 147, article 57(5)'),
    ('feature_gold_transfer_enabled', 'false'::jsonb, 'features', 'Gold inside a trade. Needs feature_trade_enabled too. Off until a lawyer confirms')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "public"."gm_settings" ("key","value","description") VALUES
    ('audit_retention_days',   '90'::jsonb, 'Days to keep GM audit rows'),
    ('donate_enabled',          'false'::jsonb, 'Donate, coin exchange, milestone gifts and the donate shop'),
    ('character_snapshot_days', '2'::jsonb,  'Days to keep the two-hour copies of characters: 2 = today and yesterday'),
    ('login_lockout_attempts', '5'::jsonb,  'Failed-login lockout threshold'),
    ('login_lockout_minutes',  '15'::jsonb, 'Lockout window in minutes'),
    ('banned_words', '"cặc|lồn|buồi|đụ má|đụ mẹ|địt mẹ|địt|đéo mẹ|vãi lồn|khốn nạn|chó đẻ|óc chó|súc sinh|mẹ kiếp|con đĩ|đồ đĩ|fuck|bitch"'::jsonb, 'Words masked in chat, mail and names, separated by |')
ON CONFLICT ("key") DO NOTHING;
