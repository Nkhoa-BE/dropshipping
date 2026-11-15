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

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Nhà cung cấp dùng chung toàn hệ thống (Contract V2.6): ADMIN tạo/sửa/ngừng sử dụng, USER chỉ xem và chọn.
 *
 * Quyết định kỹ thuật:
 * - Bỏ khóa ngoại {@code user_id}: một nhà cung cấp thật (một pháp nhân) chỉ có một dòng, thông tin pháp lý
 *   do Admin kiểm soát. Phương án giữ user_id + cờ "dùng chung" bị loại vì vẫn sinh nhiều bản sao cùng pháp nhân.
 * - UNIQUE(name) và UNIQUE(tax_code): MySQL cho phép nhiều NULL trong cột UNIQUE nên "UNIQUE khi có" mã số thuế
 *   không cần cột phụ hay trigger. Collation mặc định utf8mb4_0900_ai_ci không phân biệt hoa thường VÀ dấu,
 *   nên "Xưởng A" trùng "Xuong A"; service kiểm tra trước bằng truy vấn cùng collation để trả 409 rõ ràng.
 * - Không xóa cứng: {@code active} = false là "ngừng sử dụng"; liên kết Product Source cũ vẫn trỏ tới được.
 * - Ba danh sách (paymentMethods, productCategories, certifications) lưu cột JSON dạng chuỗi, cùng cách
 *   ComplianceRule.keywords: chỉ đọc/ghi nguyên mảng, không truy vấn theo phần tử, nên không cần bảng con.
 * - Các cột cũ phone, email, link, address giữ nguyên tên để dữ liệu V2.5 không phải chép sang cột mới.
 */
@Entity
@Table(
        name = "suppliers",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_suppliers_name", columnNames = "name"),
                @UniqueConstraint(name = "uk_suppliers_tax_code", columnNames = "tax_code")
        }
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

    // ---------- Định danh & pháp lý ----------

    /** Tên đầy đủ tiếng Việt (theo giấy ĐKKD). */
    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "english_name", length = 255)
    private String englishName;

    @Column(name = "short_name", length = 100)
    private String shortName;

    /** Mã số thuế 10 số, hoặc 10 số + "-" + 3 số (chi nhánh). */
    @Column(name = "tax_code", length = 14)
    private String taxCode;

    /** Địa chỉ đăng ký kinh doanh. */
    @Column(name = "registered_address", length = 500)
    private String registeredAddress;

    /** Văn phòng/kho thực tế (cột cũ V2.5). */
    @Column(name = "address", length = 500)
    private String address;

    @Column(name = "legal_rep_name", length = 150)
    private String legalRepName;

    @Column(name = "legal_rep_title", length = 100)
    private String legalRepTitle;

    /** Chỉ lưu URL tài liệu, không upload tệp. */
    @Column(name = "business_license_url", length = 1000)
    private String businessLicenseUrl;

    // ---------- Liên hệ ----------

    @Column(name = "contact_name", length = 150)
    private String contactName;

    @Column(name = "contact_title", length = 100)
    private String contactTitle;

    /** Di động (cột cũ V2.5). */
    @Column(name = "phone", length = 20)
    private String phone;

    @Column(name = "landline", length = 20)
    private String landline;

    @Column(name = "email", length = 150)
    private String email;

    /** Website (cột cũ V2.5). */
    @Column(name = "link", length = 1000)
    private String link;

    // ---------- Tài chính & thanh toán ----------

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

    @Column(name = "payment_terms", length = 255)
    private String paymentTerms;

    @Column(name = "credit_limit", precision = 15, scale = 2)
    private BigDecimal creditLimit;

    @Column(name = "invoice_email", length = 150)
    private String invoiceEmail;

    @Column(name = "tax_note", length = 500)
    private String taxNote;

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

    /** Mảng JSON chuỗi (ISO 9001, HACCP, VietGAP, đại lý chính hãng...); null khi không có. */
    @Column(name = "certifications", columnDefinition = "JSON")
    private String certifications;

    @Column(name = "after_sales_policy", columnDefinition = "TEXT")
    private String afterSalesPolicy;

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
