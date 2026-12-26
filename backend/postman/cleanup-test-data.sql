-- =====================================================================================
-- Dọn tài khoản test do collection Postman tạo ra (ca đăng ký #1: pm.reg.<số>@example.test)
-- =====================================================================================
-- XÓA : users có email khớp 'pm.reg.%@example.test' và role = 'USER', kèm dữ liệu phụ thuộc:
--       password_reset_tokens, ai_usage_logs, chat_messages (V2.15), products và mọi thứ gắn với sản phẩm
--       (contents → compliance_checks, costs, revenues, product_analyses, product_suppliers).
--       Thêm: quy tắc tuân thủ mã PM_… đã tắt (mỗi lượt TC-ADM-31 tạo 1 quy tắc, TC-ADM-39 tắt; không có API xóa).
-- GIỮ : postman.seller.a/b/c@example.test (tài khoản A/B/C dùng lại giữa các lượt chạy),
--       Admin và mọi tài khoản thật. Không đụng suppliers, catalog_products và các quy tắc tuân thủ
--       khác (dùng chung, không thuộc tài khoản nào).
--
-- Mặc định là CHẠY THỬ: xem trước, xóa trong transaction, in kết quả sau khi xóa rồi ROLLBACK.
-- Muốn xóa thật thì đặt @cleanup_apply = 1 trước khi chạy file (xem backend/postman/README.md).
-- =====================================================================================

SET @cleanup_apply = COALESCE(@cleanup_apply, 0);
SELECT IF(@cleanup_apply = 1, 'XÓA THẬT (COMMIT ở cuối)', 'CHẠY THỬ (ROLLBACK ở cuối)') AS che_do;

START TRANSACTION;

-- ---------------------------------------------------------------- Chọn tài khoản cần xóa
DROP TEMPORARY TABLE IF EXISTS cleanup_users;
CREATE TEMPORARY TABLE cleanup_users (id BIGINT PRIMARY KEY)
SELECT id FROM users
WHERE email LIKE 'pm.reg.%@example.test'
  AND role = 'USER'
  AND email NOT LIKE 'postman.seller.%';

DROP TEMPORARY TABLE IF EXISTS cleanup_products;
CREATE TEMPORARY TABLE cleanup_products (id BIGINT PRIMARY KEY)
SELECT p.id FROM products p JOIN cleanup_users cu ON cu.id = p.user_id;

-- ---------------------------------------------------------------- Bước 1: xem trước
SELECT u.id, u.email, u.role, u.status, u.created_at
FROM users u JOIN cleanup_users cu ON cu.id = u.id
ORDER BY u.id;

-- MySQL không cho dùng một bảng TEMPORARY hai lần trong cùng câu lệnh, nên đếm từng bảng vào biến rồi in một lần.
SELECT COUNT(*) INTO @n_users    FROM cleanup_users;
SELECT COUNT(*) INTO @n_tokens   FROM password_reset_tokens t JOIN cleanup_users cu ON cu.id = t.user_id;
SELECT COUNT(*) INTO @n_ai_logs  FROM ai_usage_logs l JOIN cleanup_users cu ON cu.id = l.user_id;
SELECT COUNT(*) INTO @n_chats    FROM chat_messages m JOIN cleanup_users cu ON cu.id = m.user_id;
SELECT COUNT(*) INTO @n_products FROM cleanup_products;
SELECT COUNT(*) INTO @n_contents FROM contents c JOIN cleanup_products cp ON cp.id = c.product_id;
SELECT COUNT(*) INTO @n_checks   FROM compliance_checks k JOIN contents c ON c.id = k.content_id JOIN cleanup_products cp ON cp.id = c.product_id;
SELECT COUNT(*) INTO @n_costs    FROM costs x JOIN cleanup_products cp ON cp.id = x.product_id;
SELECT COUNT(*) INTO @n_revenues FROM revenues x JOIN cleanup_products cp ON cp.id = x.product_id;
SELECT COUNT(*) INTO @n_analyses FROM product_analyses x JOIN cleanup_products cp ON cp.id = x.product_id;
SELECT COUNT(*) INTO @n_links    FROM product_suppliers x JOIN cleanup_products cp ON cp.id = x.product_id;
SELECT COUNT(*) INTO @n_pm_rules FROM compliance_rules WHERE active = 0 AND rule_code LIKE 'PM\_%';

SELECT 'users' AS bang, @n_users AS so_dong_se_xoa
UNION ALL SELECT 'password_reset_tokens', @n_tokens
UNION ALL SELECT 'ai_usage_logs',         @n_ai_logs
UNION ALL SELECT 'chat_messages',         @n_chats
UNION ALL SELECT 'products',              @n_products
UNION ALL SELECT 'contents',              @n_contents
UNION ALL SELECT 'compliance_checks',     @n_checks
UNION ALL SELECT 'costs',                 @n_costs
UNION ALL SELECT 'revenues',              @n_revenues
UNION ALL SELECT 'product_analyses',      @n_analyses
UNION ALL SELECT 'product_suppliers',     @n_links
UNION ALL SELECT 'compliance_rules (PM_ đã tắt)', @n_pm_rules;

-- ---------------------------------------------------------------- Bước 2: xóa (con trước, cha sau)
-- Ghi rõ từng bảng thay vì dựa vào ON DELETE CASCADE, để kết quả không phụ thuộc cách Hibernate tạo khóa ngoại.
-- chat_messages trước: khóa ngoại user_id tới users và product_id tới products (V2.15, A.13).
DELETE m FROM chat_messages m     JOIN cleanup_users cu ON cu.id = m.user_id;
DELETE k FROM compliance_checks k JOIN contents c ON c.id = k.content_id JOIN cleanup_products cp ON cp.id = c.product_id;
DELETE c FROM contents c          JOIN cleanup_products cp ON cp.id = c.product_id;
DELETE x FROM costs x             JOIN cleanup_products cp ON cp.id = x.product_id;
DELETE x FROM revenues x          JOIN cleanup_products cp ON cp.id = x.product_id;
DELETE x FROM product_analyses x  JOIN cleanup_products cp ON cp.id = x.product_id;
DELETE x FROM product_suppliers x JOIN cleanup_products cp ON cp.id = x.product_id;
DELETE p FROM products p          JOIN cleanup_products cp ON cp.id = p.id;
DELETE t FROM password_reset_tokens t JOIN cleanup_users cu ON cu.id = t.user_id;
DELETE l FROM ai_usage_logs l     JOIN cleanup_users cu ON cu.id = l.user_id;
DELETE u FROM users u             JOIN cleanup_users cu ON cu.id = u.id;
-- Quy tắc tuân thủ là dữ liệu hệ thống: không bảng nào có khóa ngoại tới compliance_rules (compliance_checks chỉ
-- lưu warning_details dạng JSON), nên xóa độc lập với các bảng trên. '\_' là dấu gạch dưới thật, không phải ký tự đại diện.
DELETE FROM compliance_rules WHERE active = 0 AND rule_code LIKE 'PM\_%';

-- ---------------------------------------------------------------- Bước 3: kiểm tra sau khi xóa (vẫn trong transaction)
SELECT
  (SELECT COUNT(*) FROM users WHERE email LIKE 'pm.reg.%@example.test')   AS pm_reg_con_lai,
  (SELECT COUNT(*) FROM users WHERE email LIKE 'postman.seller.%@example.test') AS postman_seller_giu,
  (SELECT COUNT(*) FROM users WHERE role = 'ADMIN')                       AS admin_giu,
  (SELECT COUNT(*) FROM users)                                            AS tong_tai_khoan_sau;

-- ---------------------------------------------------------------- Kết thúc
-- @cleanup_apply = 1 → COMMIT; còn lại → không làm gì, rồi ROLLBACK bên dưới trả lại toàn bộ.
SET @cleanup_end = IF(@cleanup_apply = 1, 'COMMIT', 'DO 0');
PREPARE cleanup_stmt FROM @cleanup_end;
EXECUTE cleanup_stmt;
DEALLOCATE PREPARE cleanup_stmt;
ROLLBACK;

SELECT IF(@cleanup_apply = 1, 'Đã COMMIT: dữ liệu đã bị xóa', 'Đã ROLLBACK: chưa xóa gì') AS ket_qua,
       (SELECT COUNT(*) FROM users WHERE email LIKE 'pm.reg.%@example.test') AS pm_reg_hien_co;

DROP TEMPORARY TABLE IF EXISTS cleanup_products;
DROP TEMPORARY TABLE IF EXISTS cleanup_users;
