package com.dropshipassistant.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

/**
 * Nhà cung cấp dùng chung toàn hệ thống (Contract V2.6, rút gọn ở V2.7): ADMIN tạo/sửa/ngừng sử dụng,
 * USER chỉ xem và chọn.
 *
 * Quyết định kỹ thuật:
 * - V2.7 chỉ giữ các trường đồ án thực sự dùng (định danh, liên hệ, ngân hàng, năng lực cung ứng). Các trường
 *   pháp lý/tài chính chi tiết của V2.6 (mã số thuế, người đại diện, hạn mức công nợ...) bỏ hẳn: không có chức
 *   năng nào đọc chúng, giữ lại chỉ thêm ô nhập và quy tắc kiểm tra phải bảo trì. Cột cũ trong CSDL do
 *   scripts/v27_supplier_cleanup.sql xóa (ddl-auto=update không xóa cột).
 * - Một số điện thoại duy nhất ({@code phone}): gộp số bàn vào, vì giao diện chỉ cần một số để gọi.
 * - Không user_id, UNIQUE(name): collation utf8mb4_0900_ai_ci không phân biệt hoa thường VÀ dấu, nên
 *   "Xưởng A" trùng "Xuong A"; service kiểm tra trước để trả 409 rõ ràng.
 * - Không xóa cứng: {@code active} = false là "ngừng sử dụng"; liên kết Product Source cũ vẫn trỏ tới được.
 * - Hai danh sách (paymentMethods, productCategories) lưu cột JSON dạng chuỗi như ComplianceRule.keywords:
 *   chỉ đọc/ghi nguyên mảng, không truy vấn theo phần tử, nên không cần bảng con.
 */
@Entity
@Table(
        name = "suppliers",
        uniqueConstraints = @UniqueConstraint(name = "uk_suppliers_name", columnNames = "name")
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Supplier {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // ---------- Định danh ----------

    /** Tên đầy đủ (theo giấy ĐKKD nếu có). */
    @Column(name = "name", nullable = false, length = 255)
    private String name;

    /** Địa chỉ đăng ký kinh doanh. */
    @Column(name = "registered_address", length = 500)
    private String registeredAddress;

    /** Văn phòng/kho thực tế (cột cũ V2.5). */
    @Column(name = "address", length = 500)
    private String address;

    // ---------- Liên hệ ----------

    @Column(name = "contact_name", length = 150)
    private String contactName;

    @Column(name = "contact_title", length = 100)
    private String contactTitle;

    /** Số điện thoại duy nhất (di động hoặc số bàn; V2.7 gộp landline vào đây). */
    @Column(name = "phone", length = 20)
    private String phone;

    @Column(name = "email", length = 150)
    private String email;

    /** Website (cột cũ V2.5). */
    @Column(name = "link", length = 1000)
    private String link;

    // ---------- Ngân hàng & thanh toán ----------

    @Column(name = "bank_account_number", length = 30)
    private String bankAccountNumber;

    @Column(name = "bank_account_name", length = 255)
    private String bankAccountName;

    @Column(name = "bank_name", length = 150)
    private String bankName;

    @Column(name = "bank_branch", length = 150)
    private String bankBranch;

    /** Mảng JSON tên hằng PaymentMethod; null khi không có. */
    @Column(name = "payment_methods", columnDefinition = "JSON")
    private String paymentMethods;

    // ---------- Năng lực cung ứng ----------

    /** Mảng JSON chuỗi (≤ 20 phần tử); null khi không có. */
    @Column(name = "product_categories", columnDefinition = "JSON")
    private String productCategories;

    @Column(name = "supply_capacity", length = 500)
    private String supplyCapacity;

    @Column(name = "lead_time_days")
    private Integer leadTimeDays;

    @Column(name = "moq")
    private Integer moq;

    // ---------- Hệ thống ----------

    /**
     * DEFAULT 1 trong DDL: khi ddl-auto=update thêm cột này vào bảng đã có dữ liệu, MySQL điền 1 cho dòng cũ;
     * thiếu DEFAULT thì cột BIT NOT NULL nhận 0 và mọi nhà cung cấp cũ thành "đã ngừng".
     */
    @Column(name = "active", nullable = false)
    @ColumnDefault("1")
    @Builder.Default
    private Boolean active = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
