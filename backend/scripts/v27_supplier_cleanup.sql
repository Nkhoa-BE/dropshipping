-- =====================================================================================================
-- V2.7 – Rút gọn hồ sơ nhà cung cấp và dọn trùng "CJ Dropshipping"
-- File: backend/scripts/v27_supplier_cleanup.sql            (MySQL 8.0+)
--
-- VÌ SAO CẦN SCRIPT: entity V2.7 bỏ 12 trường và landline, nhưng spring.jpa.hibernate.ddl-auto=update KHÔNG xóa
-- cột/ràng buộc cũ. Cột cũ đều cho phép NULL nên Backend V2.7 vẫn chạy được khi chưa chạy script; script dùng để:
--   - dọn các bản "CJ Dropshipping" trùng, khác nhau chỉ ở khoảng trắng đầu/cuối, NBSP hoặc nhiều khoảng trắng
--     liên tiếp ở giữa (collation utf8mb4_0900_ai_ci là NO PAD nên UNIQUE(name) không chặn được);
--   - giữ số bàn của nhà cung cấp chỉ có landline (chuyển sang phone) trước khi xóa cột;
--   - xóa cột và UNIQUE(tax_code) không còn dùng, để lược đồ khớp Contract V2.7.
--
-- CÁCH CHẠY:
--   1. DỪNG Backend (và không chạy `mvn test` có biến DB_*).
--   2. Phải chạy v26_supplier_migration.sql TRƯỚC (script kiểm tra ở bước (a), còn cột user_id thì dừng).
--   3. mysql -u root -p dropship_assistant < backend/scripts/v27_supplier_cleanup.sql
--      hoặc MySQL Workbench: chọn schema dropship_assistant, Execute (Ctrl+Shift+Enter).
--   4. Xem mục (e): các giá trị PHAI_BANG_1 / PHAI_BANG_0.
--   5. Khởi động Backend V2.7: SupplierSeeder bổ sung thông tin tham khảo cho CJ nếu productCategories còn trống.
--
-- CHẠY LẠI AN TOÀN: sao lưu chỉ tạo ở lần đầu (giữ bản V2.6 gốc); sau lần đầu chỉ còn 1 CJ nên bước gộp không
-- làm gì; cột/index đã xóa thì bỏ qua (kiểm tra information_schema trước mỗi ALTER).
-- =====================================================================================================

-- Dừng ngay nếu chưa chọn schema (lỗi "No database selected")
SELECT DATABASE() AS schema_dang_dung, COUNT(*) AS so_nha_cung_cap_hien_tai FROM suppliers;

-- -----------------------------------------------------------------------------------------------------
-- (a) KIỂM TRA TRƯỚC: còn cột user_id nghĩa là chưa chạy migration V2.6 → dừng.
--     SQL thuần (không stored procedure, để chạy được cả bằng mysql CLI lẫn Workbench) không có lệnh "dừng
--     script", nên cố ý chạy một câu lỗi có tên bảng là thông báo: mysql CLI và Workbench (mặc định) dừng ở lỗi
--     đầu tiên, và thông báo lỗi hiển thị nguyên văn câu cần làm.
-- -----------------------------------------------------------------------------------------------------
SET @has_user_id := (SELECT COUNT(*) FROM information_schema.COLUMNS
                     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers' AND COLUMN_NAME = 'user_id');
SELECT IF(@has_user_id > 0,
          'DỪNG: bảng suppliers vẫn còn cột user_id. Chạy v26_supplier_migration.sql trước',
          'OK: đã chạy migration V2.6') AS kiem_tra_truoc;
SET @sql := IF(@has_user_id > 0,
               'SELECT * FROM `DUNG LAI - Chay v26_supplier_migration.sql truoc`',
               'DO 0');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Workbench bật Safe Updates mặc định, chặn DELETE/UPDATE dạng JOIN bên dưới
SET @old_safe_updates := @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

-- Sao lưu – chỉ tạo ở lần chạy đầu (CREATE TABLE IF NOT EXISTS ... SELECT không làm gì nếu bảng đã có)
CREATE TABLE IF NOT EXISTS suppliers_backup_v26 AS SELECT * FROM suppliers;
CREATE TABLE IF NOT EXISTS product_suppliers_backup_v26 AS SELECT * FROM product_suppliers;

-- -----------------------------------------------------------------------------------------------------
-- (b) GỘP CJ TRÙNG. Là CJ mọi dòng có tên — sau khi chuẩn hóa khoảng trắng — khớp 'CJ Dropshipping' theo
--     utf8mb4_0900_ai_ci (không phân biệt hoa thường/dấu). Chuẩn hóa theo 3 bước:
--       1) REPLACE NBSP (U+00A0) → dấu cách;
--       2) REGEXP_REPLACE mọi chuỗi khoảng trắng liên tiếp ([[:space:]]+: dấu cách, tab, xuống dòng, kể cả khoảng
--          trắng Unicode khác) → MỘT dấu cách, nên "CJ  Dropshipping", "CJ \t Dropshipping" đều thành
--          "CJ Dropshipping";
--       3) TRIM hai đầu.
--     REGEXP_REPLACE có từ MySQL 8.0.4 (thư viện ICU), không cần stored function. Bước 1 vẫn giữ dù [[:space:]]
--     của ICU đã gồm NBSP, để kết quả không phụ thuộc phiên bản ICU. Biểu thức này lặp lại ở câu kiểm tra (e);
--     sửa thì sửa cả hai chỗ.
--     Chạy lại an toàn: sau lần đầu chỉ còn một dòng khớp (bản giữ, tên đã chuẩn hóa ở b4) nên không gộp gì thêm.
--     Giữ MIN(id); với mỗi sản phẩm chỉ giữ MỘT liên kết tới CJ (ưu tiên dòng vốn trỏ tới bản giữ, không có thì
--     dòng id nhỏ nhất), các dòng khác xóa để không vi phạm UNIQUE(product_id, supplier_id); rồi trỏ phần còn lại
--     về bản giữ, xóa bản thừa, chuẩn hóa tên. Thứ tự này bắt buộc: product_suppliers có ON DELETE CASCADE.
-- -----------------------------------------------------------------------------------------------------
DROP TABLE IF EXISTS tmp_v27_cj;
CREATE TABLE tmp_v27_cj (id BIGINT NOT NULL PRIMARY KEY);
INSERT INTO tmp_v27_cj (id)
SELECT id FROM suppliers
WHERE TRIM(REGEXP_REPLACE(REPLACE(name, CHAR(0xC2A0 USING utf8mb4), ' '), '[[:space:]]+', ' '))
          COLLATE utf8mb4_0900_ai_ci
      = _utf8mb4'CJ Dropshipping' COLLATE utf8mb4_0900_ai_ci;

SET @cj_keep := (SELECT MIN(id) FROM tmp_v27_cj);
SELECT @cj_keep AS cj_giu_lai_id,
       (SELECT COUNT(*) FROM tmp_v27_cj) - IF(@cj_keep IS NULL, 0, 1) AS so_ban_cj_thua;

DROP TABLE IF EXISTS tmp_v27_ps;
CREATE TABLE tmp_v27_ps (
    ps_id      BIGINT  NOT NULL PRIMARY KEY,
    product_id BIGINT  NOT NULL,
    at_keep    TINYINT NOT NULL
);
INSERT INTO tmp_v27_ps (ps_id, product_id, at_keep)
SELECT ps.id, ps.product_id, IF(ps.supplier_id = @cj_keep, 1, 0)
FROM product_suppliers ps
JOIN tmp_v27_cj c ON c.id = ps.supplier_id;

DROP TABLE IF EXISTS tmp_v27_ps_keep;
CREATE TABLE tmp_v27_ps_keep (
    product_id BIGINT NOT NULL PRIMARY KEY,
    keep_ps_id BIGINT NOT NULL
);
INSERT INTO tmp_v27_ps_keep (product_id, keep_ps_id)
SELECT product_id, COALESCE(MIN(CASE WHEN at_keep = 1 THEN ps_id END), MIN(ps_id))
FROM tmp_v27_ps
GROUP BY product_id;

-- b1. Xóa liên kết trùng (product_id, CJ)
DELETE ps
FROM product_suppliers ps
JOIN tmp_v27_ps t ON t.ps_id = ps.id
JOIN tmp_v27_ps_keep k ON k.product_id = t.product_id
WHERE ps.id <> k.keep_ps_id;
SELECT ROW_COUNT() AS so_lien_ket_cj_trung_da_xoa;

-- b2. Trỏ liên kết còn lại về bản giữ
UPDATE product_suppliers ps
JOIN tmp_v27_cj c ON c.id = ps.supplier_id
SET ps.supplier_id = @cj_keep
WHERE ps.supplier_id <> @cj_keep;
SELECT ROW_COUNT() AS so_lien_ket_cj_da_chuyen;

-- b3. Xóa bản CJ thừa
DELETE s
FROM suppliers s
JOIN tmp_v27_cj c ON c.id = s.id
WHERE s.id <> @cj_keep;
SELECT ROW_COUNT() AS so_ban_cj_da_xoa;

-- b4. Chuẩn hóa tên (bỏ NBSP/khoảng trắng thừa) và bảo đảm CJ đang dùng (CJ không được ngừng sử dụng)
UPDATE suppliers SET name = 'CJ Dropshipping', active = 1 WHERE id = @cj_keep;

-- -----------------------------------------------------------------------------------------------------
-- (c) CHUYỂN landline VÀO phone khi phone NULL hoặc rỗng (cùng VARCHAR(20) nên không bị cắt).
--     Nhà cung cấp có cả hai số thì giữ phone, số bàn còn trong suppliers_backup_v26.
-- -----------------------------------------------------------------------------------------------------
SET @sql := (
    SELECT IF(COUNT(*) > 0,
              'UPDATE suppliers SET phone = TRIM(landline) WHERE (phone IS NULL OR TRIM(phone) = '''') AND landline IS NOT NULL AND TRIM(landline) <> ''''',
              'SELECT ''c: không còn cột landline'' AS bo_qua')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers' AND COLUMN_NAME = 'landline');
-- ROW_COUNT() phải đọc NGAY sau EXECUTE: DEALLOCATE PREPARE đặt lại số đếm. Giá trị -1 = bước này bị bỏ qua
-- (đã xóa cột landline ở lần chạy trước).
PREPARE stmt FROM @sql; EXECUTE stmt;
SELECT ROW_COUNT() AS so_nha_cung_cap_chuyen_so_ban_sang_phone;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------------------------------
-- (d) XÓA UNIQUE(tax_code) VÀ CÁC CỘT ĐÃ BỎ. Tên index tra trong information_schema (cùng nguồn với
--     SHOW CREATE TABLE suppliers), không viết cứng uk_suppliers_tax_code phòng khi Hibernate/người khác đặt tên
--     khác. Chỉ DROP cột đang tồn tại; gom vào một ALTER để MySQL dựng lại bảng một lần.
-- -----------------------------------------------------------------------------------------------------
SET @sql := (
    SELECT CONCAT('ALTER TABLE suppliers ',
                  GROUP_CONCAT(DISTINCT CONCAT('DROP INDEX `', INDEX_NAME, '`') SEPARATOR ', '))
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers' AND COLUMN_NAME = 'tax_code');
SET @sql := COALESCE(@sql, 'SELECT ''d1: không còn index trên tax_code'' AS bo_qua');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := (
    SELECT CONCAT('ALTER TABLE suppliers ',
                  GROUP_CONCAT(CONCAT('DROP COLUMN `', COLUMN_NAME, '`') ORDER BY ORDINAL_POSITION SEPARATOR ', '))
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers'
      AND COLUMN_NAME IN ('english_name', 'short_name', 'tax_code', 'legal_rep_name', 'legal_rep_title',
                          'business_license_url', 'payment_terms', 'credit_limit', 'invoice_email', 'tax_note',
                          'certifications', 'after_sales_policy', 'landline'));
SET @sql := COALESCE(@sql, 'SELECT ''d2: các cột đã bỏ đều đã xóa trước đó'' AS bo_qua');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------------------------------
-- (e) KIỂM TRA SAU KHI DỌN
-- -----------------------------------------------------------------------------------------------------
SELECT
    (SELECT COUNT(*) FROM suppliers WHERE name = 'CJ Dropshipping')                       AS cj_PHAI_BANG_1,
    (SELECT COUNT(*) FROM suppliers
       WHERE TRIM(REGEXP_REPLACE(REPLACE(name, CHAR(0xC2A0 USING utf8mb4), ' '), '[[:space:]]+', ' '))
                 COLLATE utf8mb4_0900_ai_ci
             = _utf8mb4'CJ Dropshipping' COLLATE utf8mb4_0900_ai_ci)                      AS cj_ke_ca_bien_the_PHAI_BANG_1,
    (SELECT COUNT(*) FROM product_suppliers ps
       LEFT JOIN suppliers s ON s.id = ps.supplier_id WHERE s.id IS NULL)                  AS mo_coi_PHAI_BANG_0,
    (SELECT COUNT(*) FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'suppliers'
         AND COLUMN_NAME IN ('english_name', 'short_name', 'tax_code', 'legal_rep_name', 'legal_rep_title',
                             'business_license_url', 'payment_terms', 'credit_limit', 'invoice_email',
                             'tax_note', 'certifications', 'after_sales_policy', 'landline'))
                                                                                          AS cot_da_bo_PHAI_BANG_0;
-- cj_PHAI_BANG_1 = 0 chỉ khi CSDL chưa từng có CJ: SupplierSeeder tạo khi khởi động Backend.

SELECT (SELECT COUNT(*) FROM suppliers_backup_v26)         AS nha_cung_cap_truoc_v26,
       (SELECT COUNT(*) FROM suppliers)                    AS nha_cung_cap_sau,
       (SELECT COUNT(*) FROM product_suppliers_backup_v26) AS lien_ket_truoc_v26,
       (SELECT COUNT(*) FROM product_suppliers)            AS lien_ket_sau;

SELECT id, name, phone, link, active + 0 AS active, product_categories FROM suppliers WHERE name = 'CJ Dropshipping';

-- Lược đồ sau khi dọn: chỉ còn UNIQUE KEY uk_suppliers_name (name); không còn tax_code, landline, ...
SHOW CREATE TABLE suppliers;

-- Dọn bảng trung gian. GIỮ suppliers_backup_v26, product_suppliers_backup_v26 tới khi kiểm thử xong V2.7;
-- sau đó: DROP TABLE suppliers_backup_v26, product_suppliers_backup_v26;
DROP TABLE IF EXISTS tmp_v27_ps_keep;
DROP TABLE IF EXISTS tmp_v27_ps;
DROP TABLE IF EXISTS tmp_v27_cj;

SET SQL_SAFE_UPDATES = @old_safe_updates;
