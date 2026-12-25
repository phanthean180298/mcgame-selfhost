--
-- Warning mails to players. Both kinds start switched off; the first week after the server begins to
-- watch only writes alerts. {ten} becomes the name of the character. Operators edit these on the dashboard.
--

INSERT INTO "public"."alert_mail_rules" ("kind","subject","body") VALUES
    ('shared_address', 'Nhắc nhở về nhiều tài khoản', 'Chào {ten}, hệ thống thấy nhiều tài khoản cùng chơi ở một nơi. Nếu bạn chơi cùng người nhà hoặc ở quán net thì không cần làm gì. Nếu một người dùng nhiều tài khoản để gom vật phẩm, hãy dừng lại. Cần giải thích thêm, bạn hãy gửi yêu cầu hỗ trợ.'),
    ('bot',            'Nhắc nhở về công cụ ngoài',    'Chào {ten}, hệ thống thấy thao tác của nhân vật đều bất thường trong thời gian dài. Nút Auto của trò chơi được phép dùng. Công cụ tự bấm hoặc phần mềm bên ngoài thì không. Nếu bạn không dùng công cụ nào, hãy gửi yêu cầu hỗ trợ để chúng tôi xem lại.')
ON CONFLICT ("kind") DO NOTHING;
