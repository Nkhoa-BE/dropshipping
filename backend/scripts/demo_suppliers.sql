-- =====================================================================================
-- Chuẩn bị dữ liệu nhà cung cấp cho demo / chụp ảnh (còn khoảng 10 nhà cung cấp, có thông tin mẫu)
-- =====================================================================================
-- 1. XÓA nhà cung cấp test do collection Postman tạo (backend/postman/dropship-assistant.postman_collection.json):
--      "Xưởng PM <runId> Đang dùng", "Xưởng PM <runId> Sẽ ngừng" (00 Chuẩn bị), "Xưởng Bạc PM <runId>" (TC-ADM-62),
--    tức tên chứa ' PM ' hoặc bắt đầu 'Xưởng PM ' / 'Xưởng Bạc PM ', CHỈ KHI không còn dòng product_suppliers nào
--    trỏ tới. Khóa ngoại product_suppliers.supplier_id có ON DELETE CASCADE: xóa nhà cung cấp còn liên kết sẽ xóa
--    luôn liên kết nguồn hàng của người bán, nên điều kiện NOT EXISTS là bắt buộc. Nhà cung cấp test còn liên kết
--    được GIỮ và in ra (kèm sản phẩm, chủ sản phẩm) để Khoa xử lý.
-- 2. GIỮ 'CJ Dropshipping' nguyên trạng (công ty thật: không điền điện thoại, email, địa chỉ).
-- 3. CẬP NHẬT thông tin mẫu cho 'Xưởng bạc Nghĩa Ô', 'Xưởng B', 'Xưởng C'; đổi tên Xưởng B, C thành @name_b, @name_c.
-- 4. THÊM 6 nhà cung cấp mới; tên đã tồn tại thì bỏ qua (chạy lại file không tạo trùng).
-- 5. In danh sách nhà cung cấp còn lại.
--
-- Dữ liệu mẫu là hư cấu, không có số tài khoản ngân hàng. Mọi giá trị qua được kiểm tra của #55/#56
-- (SupplierRequest): điện thoại ^[0-9+()\-\s]{8,20}$, email đúng định dạng và ≤ 150 ký tự, có ít nhất một liên hệ,
-- lead_time_days, moq ≥ 0, độ dài các cột trong giới hạn.
--
-- Mặc định là CHẠY THỬ: xem trước, làm trong transaction, in kết quả rồi ROLLBACK.
-- Muốn ghi thật thì đặt @cleanup_apply = 1 trước khi chạy file (cùng cách backend/postman/cleanup-test-data.sql).
-- Cuối file đặt lại @cleanup_apply = NULL để lần chạy sau trong cùng phiên không vô tình COMMIT.
-- =====================================================================================

-- ---------------------------------------------------------------- Tên mới cho Xưởng B, Xưởng C (SỬA TRƯỚC KHI CHẠY)
-- Đề xuất theo danh mục sản phẩm đang gắn với từng xưởng (bản sao lưu ngày 13/12/2026; Bước 1 in số liệu hiện tại):
--   Xưởng B: hàng nhiều ngành — Văn phòng phẩm 35, Thú cưng 25, Nhẫn 17, Đồ gia dụng nhà bếp 15, Thời trang nữ 15,
--            Phụ kiện điện thoại 11, Đồ gia đình 9 → tên kiểu tổng kho bán sỉ. Phương án khác: 'Văn phòng phẩm Ánh Dương'.
--   Xưởng C: 'điện thoại' (1 sản phẩm) và 1 sản phẩm chưa có danh mục → thiết bị số.
-- Tên phải khác mọi nhà cung cấp khác (so sánh không phân biệt hoa thường và dấu, như #55/#56); trùng thì Bước 4
-- bỏ qua việc đổi tên và báo ra.
SET @name_b = 'Tổng kho sỉ Phúc An';
SET @name_c = 'Thiết bị số Bảo Minh';

-- ---------------------------------------------------------------- Phiên làm việc
-- Workbench bật safe update mode (lỗi 1175 với DELETE/UPDATE không lọc theo khóa); tắt cho phiên này, cuối file trả lại.
SET @old_sql_safe_updates = @@SESSION.sql_safe_updates;
SET SESSION sql_safe_updates = 0;

SET @cleanup_apply = COALESCE(@cleanup_apply, 0);
SELECT IF(@cleanup_apply = 1, 'GHI THẬT (COMMIT ở cuối)', 'CHẠY THỬ (ROLLBACK ở cuối)') AS che_do,
       @name_b AS ten_moi_xuong_b, @name_c AS ten_moi_xuong_c;

START TRANSACTION;

-- ---------------------------------------------------------------- Chọn dữ liệu
-- Nhà cung cấp test. ' PM ' so khớp phân biệt hoa thường (utf8mb4_bin) để không bắt nhầm tên thật có chữ "pm";
-- hai tiền tố dùng collation của cột (không phân biệt hoa thường, dấu), cũng chỉ khớp tên test.
DROP TEMPORARY TABLE IF EXISTS demo_test_suppliers;
CREATE TEMPORARY TABLE demo_test_suppliers (id BIGINT PRIMARY KEY, link_count INT NOT NULL)
SELECT s.id, (SELECT COUNT(*) FROM product_suppliers ps WHERE ps.supplier_id = s.id) AS link_count
FROM suppliers s
WHERE (s.name LIKE '% PM %' COLLATE utf8mb4_bin
       OR s.name LIKE 'Xưởng PM %'
       OR s.name LIKE 'Xưởng Bạc PM %')
  AND s.name <> 'CJ Dropshipping';

-- id của 3 nhà cung cấp cần cập nhật. Xưởng B, C tìm theo tên cũ, chạy lại sau khi đã đổi tên thì tìm theo tên mới.
SET @id_nghiao = (SELECT id FROM suppliers WHERE name = 'Xưởng bạc Nghĩa Ô' LIMIT 1);
SET @id_b = COALESCE((SELECT id FROM suppliers WHERE name = 'Xưởng B' LIMIT 1),
                     (SELECT id FROM suppliers WHERE name = @name_b COLLATE utf8mb4_unicode_ci LIMIT 1));
SET @id_c = COALESCE((SELECT id FROM suppliers WHERE name = 'Xưởng C' LIMIT 1),
                     (SELECT id FROM suppliers WHERE name = @name_c COLLATE utf8mb4_unicode_ci LIMIT 1));
-- Tên mới đã thuộc về nhà cung cấp khác → không đổi tên (unique uk_suppliers_name sẽ báo lỗi).
SET @b_conflict = (SELECT COUNT(*) FROM suppliers
                   WHERE name = @name_b COLLATE utf8mb4_unicode_ci AND id <> COALESCE(@id_b, 0));
SET @c_conflict = (SELECT COUNT(*) FROM suppliers
                   WHERE name = @name_c COLLATE utf8mb4_unicode_ci AND id <> COALESCE(@id_c, 0));

-- 6 nhà cung cấp mới. product_categories dùng tên danh mục của Kho (F.8) cho khớp bộ lọc; xóa cột này nếu không cần.
DROP TEMPORARY TABLE IF EXISTS demo_new_suppliers;
CREATE TEMPORARY TABLE demo_new_suppliers (
  name               VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL PRIMARY KEY,
  contact_name       VARCHAR(150) COLLATE utf8mb4_unicode_ci,
  contact_title      VARCHAR(100) COLLATE utf8mb4_unicode_ci,
  phone              VARCHAR(20)  COLLATE utf8mb4_unicode_ci,
  email              VARCHAR(150) COLLATE utf8mb4_unicode_ci,
  address            VARCHAR(500) COLLATE utf8mb4_unicode_ci,
  lead_time_days     INT,
  moq                INT,
  supply_capacity    VARCHAR(500) COLLATE utf8mb4_unicode_ci,
  product_categories JSON,
  active             BIT(1) NOT NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
INSERT INTO demo_new_suppliers VALUES
  ('Thời trang Mộc Lam',   'Chị Lam',   'Chủ xưởng', '0900445566', 'moclam@example.com',    'Quận 6, TP.HCM',     4, 20, '1.200 sản phẩm/tháng', JSON_ARRAY('Thời trang nữ'), 1),
  ('Gia dụng Minh Phát',   'Anh Phát',  'Giám đốc',  '0900556677', 'minhphat@example.com',  'Dĩ An, Bình Dương',  5, 10, '5.000 sản phẩm/tháng', JSON_ARRAY('Đồ gia dụng nhà bếp', 'Đồ gia đình'), 1),
  ('Mỹ phẩm Thảo Mộc An',  'Chị An',    'Kinh doanh','0900667788', 'thaomocan@example.com', 'Thủ Đức, TP.HCM',    3, 50, '2.500 sản phẩm/tháng', JSON_ARRAY('Mỹ phẩm và chăm sóc da'), 1),
  ('Đồ chơi Bé Vui',       'Anh Khang', 'Bán sỉ',    '0900778899', 'bevui@example.com',     'Long Biên, Hà Nội',  6, 20, '1.000 sản phẩm/tháng', JSON_ARRAY('Đồ chơi trẻ em'), 1),
  ('Phụ kiện số Tân Tiến', 'Anh Tiến',  'Kinh doanh','0900889900', 'tantien@example.com',   'Quận 10, TP.HCM',    3, 10, '4.000 sản phẩm/tháng', JSON_ARRAY('Điện tử nhỏ'), 1),
  ('Xưởng da Phú Mỹ',      'Anh Mỹ',    'Chủ xưởng', '0900990011', 'phumy@example.com',     'Gò Vấp, TP.HCM',     7, 30, '800 sản phẩm/tháng',   JSON_ARRAY('Thời trang nam'), 0);

-- ---------------------------------------------------------------- Bước 1: xem trước
-- 1a. Nhà cung cấp test: sẽ xóa (không còn liên kết) / giữ lại (còn liên kết).
SELECT s.id, s.name, s.active, t.link_count AS so_lien_ket,
       IF(t.link_count = 0, 'SẼ XÓA', 'GIỮ: còn liên kết') AS xu_ly
FROM suppliers s JOIN demo_test_suppliers t ON t.id = s.id
ORDER BY t.link_count > 0, s.id;

-- 1b. Liên kết đang giữ nhà cung cấp test lại: Khoa quyết định gỡ liên kết (#15) hay xóa sản phẩm test.
SELECT s.name AS nha_cung_cap, ps.id AS product_supplier_id, p.id AS product_id, p.name AS san_pham,
       u.email AS chu_san_pham
FROM product_suppliers ps
JOIN suppliers s ON s.id = ps.supplier_id
JOIN products p  ON p.id = ps.product_id
JOIN users u     ON u.id = p.user_id
WHERE s.id IN (SELECT id FROM demo_test_suppliers WHERE link_count > 0)
ORDER BY s.id, p.id;

-- 1c. Danh mục sản phẩm đang gắn với Xưởng B, Xưởng C (căn cứ chọn @name_b, @name_c).
SELECT 'Xưởng B' AS xuong, COALESCE(p.category, '(chưa có danh mục)') AS danh_muc, COUNT(*) AS so_san_pham
FROM product_suppliers ps JOIN products p ON p.id = ps.product_id
WHERE ps.supplier_id = @id_b
GROUP BY p.category
UNION ALL
SELECT 'Xưởng C', COALESCE(p.category, '(chưa có danh mục)'), COUNT(*)
FROM product_suppliers ps JOIN products p ON p.id = ps.product_id
WHERE ps.supplier_id = @id_c
GROUP BY p.category
ORDER BY xuong, so_san_pham DESC;

-- 1d. Ba nhà cung cấp sẽ cập nhật và khả năng đổi tên.
SELECT 'Xưởng bạc Nghĩa Ô' AS muc_tieu, @id_nghiao AS id, IF(@id_nghiao IS NULL, 'KHÔNG TÌM THẤY', 'cập nhật') AS xu_ly
UNION ALL SELECT CONCAT('Xưởng B → ', @name_b), @id_b,
  CASE WHEN @id_b IS NULL THEN 'KHÔNG TÌM THẤY' WHEN @b_conflict > 0 THEN 'cập nhật, KHÔNG đổi tên: tên mới trùng nhà cung cấp khác' ELSE 'cập nhật và đổi tên' END
UNION ALL SELECT CONCAT('Xưởng C → ', @name_c), @id_c,
  CASE WHEN @id_c IS NULL THEN 'KHÔNG TÌM THẤY' WHEN @c_conflict > 0 THEN 'cập nhật, KHÔNG đổi tên: tên mới trùng nhà cung cấp khác' ELSE 'cập nhật và đổi tên' END;

-- 1e. Sáu nhà cung cấp mới: thêm hay bỏ qua vì tên đã có.
SELECT n.name, n.active,
       IF(EXISTS (SELECT 1 FROM suppliers s WHERE s.name = n.name), 'BỎ QUA: tên đã có', 'SẼ THÊM') AS xu_ly
FROM demo_new_suppliers n
ORDER BY n.name;

-- ---------------------------------------------------------------- Bước 2: xóa nhà cung cấp test không còn liên kết
-- NOT EXISTS kiểm lại ngay lúc xóa (không chỉ dựa vào số đếm lúc chọn) để chắc chắn CASCADE không xóa liên kết nào.
DELETE s FROM suppliers s
JOIN demo_test_suppliers t ON t.id = s.id
WHERE NOT EXISTS (SELECT 1 FROM product_suppliers ps WHERE ps.supplier_id = s.id);
SELECT ROW_COUNT() AS so_ncc_test_da_xoa;

-- ---------------------------------------------------------------- Bước 3: cập nhật thông tin mẫu cho 3 xưởng
UPDATE suppliers SET
  contact_name = 'Chị Ngọc', contact_title = 'Kinh doanh',
  phone = '0900112233', email = 'bacnghiao@example.com',
  address = 'Hoàng Mai, Hà Nội', registered_address = 'Hoàng Mai, Hà Nội',
  lead_time_days = 3, moq = 10, supply_capacity = '2.000 sản phẩm/tháng',
  updated_at = NOW(6)
WHERE id = @id_nghiao;

UPDATE suppliers SET
  name = IF(@b_conflict = 0, @name_b COLLATE utf8mb4_unicode_ci, name),
  contact_name = 'Anh Tuấn', contact_title = 'Quản lý xưởng',
  phone = '0900223344', email = 'xuong.b@example.com',
  address = 'Tân Bình, TP.HCM', registered_address = 'Tân Bình, TP.HCM',
  lead_time_days = 4, moq = 20, supply_capacity = '1.500 sản phẩm/tháng',
  updated_at = NOW(6)
WHERE id = @id_b AND name <> 'CJ Dropshipping';

UPDATE suppliers SET
  name = IF(@c_conflict = 0, @name_c COLLATE utf8mb4_unicode_ci, name),
  contact_name = 'Chị Hà', contact_title = 'Kinh doanh',
  phone = '0900334455', email = 'xuong.c@example.com',
  address = 'Bình Tân, TP.HCM', registered_address = 'Bình Tân, TP.HCM',
  lead_time_days = 5, moq = 30, supply_capacity = '3.000 sản phẩm/tháng',
  updated_at = NOW(6)
WHERE id = @id_c AND name <> 'CJ Dropshipping';

-- ---------------------------------------------------------------- Bước 4: thêm 6 nhà cung cấp mới (bỏ qua tên đã có)
INSERT INTO suppliers (name, contact_name, contact_title, phone, email, address, registered_address,
                       lead_time_days, moq, supply_capacity, product_categories, active, created_at, updated_at)
SELECT n.name, n.contact_name, n.contact_title, n.phone, n.email, n.address, n.address,
       n.lead_time_days, n.moq, n.supply_capacity, n.product_categories, n.active, NOW(6), NOW(6)
FROM demo_new_suppliers n
WHERE NOT EXISTS (SELECT 1 FROM suppliers s WHERE s.name = n.name);
SELECT ROW_COUNT() AS so_ncc_moi_da_them;

-- ---------------------------------------------------------------- Bước 5: nhà cung cấp còn lại (vẫn trong transaction)
SELECT s.id, s.name, s.active,
       (SELECT COUNT(*) FROM product_suppliers ps WHERE ps.supplier_id = s.id) AS so_lien_ket,
       s.contact_name, s.phone, s.email, s.address, s.lead_time_days, s.moq, s.supply_capacity
FROM suppliers s
ORDER BY s.active DESC, s.name;

SELECT COUNT(*) AS tong_ncc_sau, SUM(active = 1) AS dang_dung, SUM(active = 0) AS da_ngung,
       (SELECT COUNT(*) FROM suppliers WHERE name = 'CJ Dropshipping' AND phone IS NULL AND email IS NULL
                                          AND address IS NULL AND registered_address IS NULL) AS cj_giu_nguyen
FROM suppliers;

-- ---------------------------------------------------------------- Kết thúc
-- @cleanup_apply = 1 → COMMIT; còn lại → không làm gì, rồi ROLLBACK bên dưới trả lại toàn bộ.
SET @cleanup_end = IF(@cleanup_apply = 1, 'COMMIT', 'DO 0');
PREPARE cleanup_stmt FROM @cleanup_end;
EXECUTE cleanup_stmt;
DEALLOCATE PREPARE cleanup_stmt;
ROLLBACK;

SELECT IF(@cleanup_apply = 1, 'Đã COMMIT: dữ liệu đã được ghi', 'Đã ROLLBACK: chưa đổi gì') AS ket_qua,
       (SELECT COUNT(*) FROM suppliers) AS so_ncc_hien_co;

DROP TEMPORARY TABLE IF EXISTS demo_new_suppliers;
DROP TEMPORARY TABLE IF EXISTS demo_test_suppliers;
SET @cleanup_apply = NULL;
SET SESSION sql_safe_updates = @old_sql_safe_updates;


