-- =====================================================================================================
-- V2.6 – Chuyển nhà cung cấp sang dữ liệu DÙNG CHUNG do Admin quản lý
-- File: backend/scripts/v26_supplier_migration.sql          (MySQL 8.0+)
--
-- VÌ SAO CẦN SCRIPT: spring.jpa.hibernate.ddl-auto=update chỉ THÊM cột/bảng, KHÔNG xóa cột user_id,
-- không xóa UNIQUE(user_id, name) và khóa ngoại tới users. Nếu không chạy script:
--   - user_id vẫn NOT NULL → mọi INSERT nhà cung cấp của V2.6 (không gửi user_id) lỗi, SupplierSeeder làm
--     khởi động thất bại;
--   - nhiều người bán cùng có "CJ Dropshipping" → không thêm được UNIQUE(name).
--
-- CÁCH CHẠY (theo đúng thứ tự):
--   1. DỪNG Backend (và KHÔNG chạy `mvn test` có biến DB_* — BackendApplicationTests khởi động cả ứng dụng
--      trên CSDL thật).
--   2. (Khuyến nghị) sao lưu toàn bộ: mysqldump -u root -p dropship_assistant > before_v26.sql
--   3. Chạy script:  mysql -u root -p dropship_assistant < backend/scripts/v26_supplier_migration.sql
--      hoặc MySQL Workbench: mở file, chọn schema dropship_assistant, Execute (Ctrl+Shift+Enter).
--   4. Xem kết quả mục (f) ở cuối; mọi dòng "PHAI_BANG_0" phải bằng 0.
--   5. Khởi động Backend V2.6: Hibernate thêm các cột mới còn lại (english_name, bank_*, ...), SupplierSeeder
--      thấy "CJ Dropshipping" đã có (bản giữ lại sau khi gộp) nên không tạo thêm.
--
-- CHẠY LẠI AN TOÀN: mọi bước đều kiểm tra trước (IF NOT EXISTS / information_schema), nên chạy lại sau khi
-- đã chạy xong hoặc chạy dở đều không hỏng dữ liệu: bảng sao lưu chỉ tạo ở lần đầu (giữ bản V2.5 gốc), khi đã
-- UNIQUE(name) thì bước gộp không còn gì để gộp, cột/ràng buộc đã xóa thì bỏ qua.
--
-- QUY TẮC GỘP: mỗi TÊN giữ bản có id nhỏ nhất (MIN(id)). So sánh tên theo collation của cột
-- (utf8mb4_0900_ai_ci: không phân biệt hoa thường VÀ dấu) — đúng với cách UNIQUE(name) sẽ so, nên "Xưởng A"
-- và "Xuong A" bị gộp làm một. Thông tin liên hệ của bản bị gộp KHÔNG chép sang bản giữ (tránh ghép dữ liệu
-- của hai người bán khác nhau); vẫn còn trong suppliers_backup_v25 để Admin bổ sung qua #56 nếu cần.
-- =====================================================================================================

-- Dừng ngay nếu chưa chọn schema (lỗi "No database selected")
SELECT DATABASE() AS schema_dang_dung, COUNT(*) AS so_nha_cung_cap_hien_tai FROM suppliers;

-- Workbench bật Safe Updates mặc định, chặn DELETE/UPDATE dạng JOIN bên dưới
SET @old_safe_updates := @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

-- -----------------------------------------------------------------------------------------------------
-- (a) SAO LƯU – chỉ tạo ở lần chạy đầu tiên (CREATE TABLE IF NOT EXISTS ... SELECT không làm gì nếu bảng
--     đã có), nên chạy lại vẫn giữ nguyên dữ liệu V2.5 gốc.
-- -----------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS suppliers_backup_v25 AS SELECT * FROM suppliers;
CREATE TABLE IF NOT EXISTS product_suppliers_backup_v25 AS SELECT * FROM product_suppliers;

-- -----------------------------------------------------------------------------------------------------
-- (b) CHỌN BẢN GIỮ LẠI cho mỗi tên: bảng ánh xạ old_id (bị gộp) → keep_id (MIN(id) cùng tên).
--     Dùng bảng thường (không TEMPORARY) vì MySQL không cho mở một bảng TEMPORARY hai lần trong một câu.
-- -----------------------------------------------------------------------------------------------------
DROP TABLE IF EXISTS tmp_v26_supplier_map;
CREATE TABLE tmp_v26_supplier_map (
    old_id  BIGINT NOT NULL PRIMARY KEY,
    keep_id BIGINT NOT NULL
);
INSERT INTO tmp_v26_supplier_map (old_id, keep_id)
SELECT s.id, k.keep_id
FROM suppliers s
JOIN (SELECT name, MIN(id) AS keep_id FROM suppliers GROUP BY name) k ON k.name = s.name
WHERE s.id <> k.keep_id;

SELECT COUNT(*) AS so_nha_cung_cap_se_bi_gop FROM tmp_v26_supplier_map;

-- -----------------------------------------------------------------------------------------------------
-- (c) CHUYỂN LIÊN KẾT NGUỒN HÀNG sang bản giữ lại.
--     Nếu (product_id, bản giữ) đã tồn tại thì xóa dòng trùng, ngược lại UPDATE supplier_id.
--     Tổng quát hơn một chút để không vi phạm UNIQUE(product_id, supplier_id): với mỗi cặp
--     (product_id, nhà cung cấp đích) giữ ĐÚNG MỘT dòng — ưu tiên dòng vốn đã trỏ tới bản giữ, nếu không có
--     thì dòng id nhỏ nhất — các dòng còn lại xóa. Product.cost là giá đã chụp nên không bị ảnh hưởng.
-- -----------------------------------------------------------------------------------------------------
DROP TABLE IF EXISTS tmp_v26_ps_target;
CREATE TABLE tmp_v26_ps_target (
    ps_id             BIGINT  NOT NULL PRIMARY KEY,
    product_id        BIGINT  NOT NULL,
    target_id         BIGINT  NOT NULL,
    already_at_target TINYINT NOT NULL
);
INSERT INTO tmp_v26_ps_target (ps_id, product_id, target_id, already_at_target)
SELECT ps.id, ps.product_id, COALESCE(m.keep_id, ps.supplier_id), IF(m.old_id IS NULL, 1, 0)
FROM product_suppliers ps
LEFT JOIN tmp_v26_supplier_map m ON m.old_id = ps.supplier_id;

DROP TABLE IF EXISTS tmp_v26_ps_keep;
CREATE TABLE tmp_v26_ps_keep (
    product_id BIGINT NOT NULL,
    target_id  BIGINT NOT NULL,
    keep_ps_id BIGINT NOT NULL,
    PRIMARY KEY (product_id, target_id)
);
INSERT INTO tmp_v26_ps_keep (product_id, target_id, keep_ps_id)
SELECT product_id, target_id,
       COALESCE(MIN(CASE WHEN already_at_target = 1 THEN ps_id END), MIN(ps_id))
FROM tmp_v26_ps_target
GROUP BY product_id, target_id;

-- c1. Xóa dòng trùng
DELETE ps
FROM product_suppliers ps
JOIN tmp_v26_ps_target t ON t.ps_id = ps.id
JOIN tmp_v26_ps_keep k ON k.product_id = t.product_id AND k.target_id = t.target_id
WHERE ps.id <> k.keep_ps_id;
SELECT ROW_COUNT() AS so_lien_ket_trung_da_xoa;

-- c2. Trỏ các dòng còn lại về bản giữ
UPDATE product_suppliers ps
JOIN tmp_v26_supplier_map m ON m.old_id = ps.supplier_id
SET ps.supplier_id = m.keep_id;
SELECT ROW_COUNT() AS so_lien_ket_da_chuyen;

-- -----------------------------------------------------------------------------------------------------
-- (d) XÓA NHÀ CUNG CẤP BỊ GỘP. Phải sau (c): product_suppliers.supplier_id có ON DELETE CASCADE, xóa trước
--     sẽ xóa luôn liên kết nguồn hàng của người bán.
-- -----------------------------------------------------------------------------------------------------
DELETE s
FROM suppliers s
JOIN tmp_v26_supplier_map m ON m.old_id = s.id;
SELECT ROW_COUNT() AS so_nha_cung_cap_da_xoa;

-- -----------------------------------------------------------------------------------------------------
-- (e) BỎ user_id, THÊM UNIQUE(name), UNIQUE(tax_code).
--     Tên ràng buộc do Hibernate sinh (FKxxxx...) khác nhau giữa các máy nên tra trong information_schema
--     (cùng nguồn với SHOW CREATE TABLE suppliers) rồi chạy câu lệnh động. Thứ tự bắt buộc: khóa ngoại trước,
--     vì MySQL không cho xóa index mà khóa ngoại đang dùng (lỗi 1553); rồi index; rồi cột.
-- -----------------------------------------------------------------------------------------------------
SHOW CREATE TABLE suppliers;

-- e1. Khóa ngoại suppliers.user_id → users.id
SET @sql := (
    SELECT CONCAT('ALTER TABLE suppliers ',
                  GROUP_CONCAT(DISTINCT CONCAT('DROP FOREIGN KEY `', CONSTRAINT_NAME, '`') SEPARATOR ', '))
    FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers'
      AND COLUMN_NAME = 'user_id' AND REFERENCED_TABLE_NAME IS NOT NULL);
SET @sql := COALESCE(@sql, 'SELECT ''e1: không còn khóa ngoại trên suppliers.user_id'' AS bo_qua');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- e2. Mọi index có cột user_id (UNIQUE uk_suppliers_user_name (user_id, name) và index của khóa ngoại nếu có)
SET @sql := (
    SELECT CONCAT('ALTER TABLE suppliers ',
                  GROUP_CONCAT(DISTINCT CONCAT('DROP INDEX `', INDEX_NAME, '`') SEPARATOR ', '))
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers' AND COLUMN_NAME = 'user_id');
SET @sql := COALESCE(@sql, 'SELECT ''e2: không còn index chứa user_id'' AS bo_qua');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- e3. Cột user_id
SET @sql := (
    SELECT IF(COUNT(*) > 0, 'ALTER TABLE suppliers DROP COLUMN user_id',
              'SELECT ''e3: cột user_id đã xóa trước đó'' AS bo_qua')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers' AND COLUMN_NAME = 'user_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- e4. Cột tax_code (cần có trước khi thêm UNIQUE; cùng định nghĩa với entity, Hibernate sẽ thấy và bỏ qua)
SET @sql := (
    SELECT IF(COUNT(*) = 0, 'ALTER TABLE suppliers ADD COLUMN tax_code VARCHAR(14) NULL AFTER name',
              'SELECT ''e4: cột tax_code đã có'' AS bo_qua')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers' AND COLUMN_NAME = 'tax_code');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- e5. Cột active, DEFAULT 1 để mọi nhà cung cấp cũ ở trạng thái "đang dùng". Thêm ở đây (không đợi Hibernate)
--     để trạng thái dòng cũ không phụ thuộc DDL Hibernate sinh ra.
SET @sql := (
    SELECT IF(COUNT(*) = 0, 'ALTER TABLE suppliers ADD COLUMN active BIT(1) NOT NULL DEFAULT b''1''',
              'SELECT ''e5: cột active đã có'' AS bo_qua')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers' AND COLUMN_NAME = 'active');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- e6. UNIQUE(name) – tên uk_suppliers_name trùng tên trong entity để Hibernate không tạo thêm bản thứ hai
SET @sql := (
    SELECT IF(COUNT(*) = 0, 'ALTER TABLE suppliers ADD CONSTRAINT uk_suppliers_name UNIQUE (name)',
              'SELECT ''e6: đã có UNIQUE(name)'' AS bo_qua')
    FROM information_schema.STATISTICS s
    WHERE s.TABLE_SCHEMA = DATABASE() AND s.TABLE_NAME = 'suppliers' AND s.NON_UNIQUE = 0
      AND s.COLUMN_NAME = 'name'
      AND (SELECT COUNT(*) FROM information_schema.STATISTICS s2
           WHERE s2.TABLE_SCHEMA = s.TABLE_SCHEMA AND s2.TABLE_NAME = s.TABLE_NAME
             AND s2.INDEX_NAME = s.INDEX_NAME) = 1);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- e7. UNIQUE(tax_code) – MySQL cho nhiều NULL trong UNIQUE nên "duy nhất khi có giá trị"
SET @sql := (
    SELECT IF(COUNT(*) = 0, 'ALTER TABLE suppliers ADD CONSTRAINT uk_suppliers_tax_code UNIQUE (tax_code)',
              'SELECT ''e7: đã có UNIQUE(tax_code)'' AS bo_qua')
    FROM information_schema.STATISTICS s
    WHERE s.TABLE_SCHEMA = DATABASE() AND s.TABLE_NAME = 'suppliers' AND s.NON_UNIQUE = 0
      AND s.COLUMN_NAME = 'tax_code'
      AND (SELECT COUNT(*) FROM information_schema.STATISTICS s2
           WHERE s2.TABLE_SCHEMA = s.TABLE_SCHEMA AND s2.TABLE_NAME = s.TABLE_NAME
             AND s2.INDEX_NAME = s.INDEX_NAME) = 1);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------------------------------
-- (f) KIỂM TRA SAU MIGRATION
-- -----------------------------------------------------------------------------------------------------
-- f1. Số nhà cung cấp: sau = trước − số bị gộp (lần chạy lại: so_bi_gop_lan_nay = 0)
SELECT (SELECT COUNT(*) FROM suppliers_backup_v25)      AS nha_cung_cap_truoc_v25,
       (SELECT COUNT(*) FROM suppliers)                 AS nha_cung_cap_sau,
       (SELECT COUNT(*) FROM tmp_v26_supplier_map)      AS so_bi_gop_lan_nay;

-- f2. Số liên kết nguồn hàng: sau = trước − số dòng trùng đã xóa
SELECT (SELECT COUNT(*) FROM product_suppliers_backup_v25) AS lien_ket_truoc_v25,
       (SELECT COUNT(*) FROM product_suppliers)            AS lien_ket_sau;

-- f3. Các giá trị PHAI_BANG_0
SELECT
    (SELECT COUNT(*) FROM product_suppliers ps
       LEFT JOIN suppliers s ON s.id = ps.supplier_id WHERE s.id IS NULL)              AS mo_coi_PHAI_BANG_0,
    (SELECT COUNT(*) FROM (SELECT name FROM suppliers GROUP BY name HAVING COUNT(*) > 1) d)
                                                                                       AS ten_trung_PHAI_BANG_0,
    (SELECT COUNT(*) FROM (SELECT product_id, supplier_id FROM product_suppliers
                           GROUP BY product_id, supplier_id HAVING COUNT(*) > 1) d)   AS cap_trung_PHAI_BANG_0,
    (SELECT COUNT(*) FROM (SELECT DISTINCT b.product_id FROM product_suppliers_backup_v25 b
                           JOIN products p ON p.id = b.product_id) b
       LEFT JOIN product_suppliers ps ON ps.product_id = b.product_id WHERE ps.id IS NULL)
                                                                                       AS sp_mat_nguon_PHAI_BANG_0,
    (SELECT COUNT(*) FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers' AND COLUMN_NAME = 'user_id')
                                                                                       AS cot_user_id_PHAI_BANG_0,
    (SELECT COUNT(*) FROM suppliers WHERE active = 0)                                   AS ngung_dung_PHAI_BANG_0;

-- f4. Nhà cung cấp hệ thống phải có đúng 1 dòng (0 nếu chưa người bán nào chọn từ kho: SupplierSeeder tạo
--     khi khởi động Backend)
SELECT id, name, link, active FROM suppliers WHERE name = 'CJ Dropshipping';

-- f5. Lược đồ sau migration: suppliers KHÔNG còn user_id, có UNIQUE KEY uk_suppliers_name (name),
--     uk_suppliers_tax_code (tax_code); product_suppliers giữ nguyên khóa ngoại tới suppliers.
SHOW CREATE TABLE suppliers;
SHOW CREATE TABLE product_suppliers;

-- Dọn bảng trung gian. GIỮ suppliers_backup_v25, product_suppliers_backup_v25 tới khi đã kiểm thử xong V2.6;
-- sau đó: DROP TABLE suppliers_backup_v25, product_suppliers_backup_v25;
DROP TABLE IF EXISTS tmp_v26_ps_keep;
DROP TABLE IF EXISTS tmp_v26_ps_target;
DROP TABLE IF EXISTS tmp_v26_supplier_map;

SET SQL_SAFE_UPDATES = @old_safe_updates;
