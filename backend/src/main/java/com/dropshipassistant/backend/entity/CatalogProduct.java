package com.dropshipassistant.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Sản phẩm trong kho tham khảo (Contract V2.5 A.12, bảng thứ 13): 49 sản phẩm CJ thật có điểm AI tính sẵn.
 * - Dữ liệu hệ thống, dùng chung cho mọi người dùng: không có khóa ngoại tới users (giống compliance_rules).
 * - Không có API thêm/sửa/xóa kho. Chỉ CatalogSeeder ghi: chèn khi bảng trống, hoặc đồng bộ theo file seed qua
 *   {@link #syncFrom} khi bật app.catalog.sync-on-startup (V2.10). Không có @Setter; tạo đối tượng bằng builder.
 *   (Trước V2.10 entity gắn @Immutable nên Hibernate không sinh UPDATE; bỏ để đồng bộ được điểm mới.)
 * - Giá lưu bằng USD như dữ liệu gốc CJ; quy đổi VND lúc đọc theo tỷ giá cấu hình (A.12), để đổi tỷ giá
 *   không phải nạp lại dữ liệu.
 */
@Entity
@Table(name = "catalog_products")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class CatalogProduct {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** pid CJ dạng chuỗi (19 chữ số). Lưu chuỗi vì 19 chữ số vượt giới hạn số nguyên an toàn của JavaScript. */
    @Column(name = "reference_id", nullable = false, unique = true, length = 30)
    private String referenceId;

    /** Tên gốc tiếng Anh từ CJ (F.9), giữ nguyên để chấm điểm. */
    @Column(name = "name", nullable = false, length = 255)
    private String name;

    /** Mô tả gốc tiếng Anh, giữ nguyên để chấm điểm. */
    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    /** V2.11 dòng 4: tên tiếng Việt do AI Service dịch, chỉ để hiển thị và để #51 tạo sản phẩm; null = chưa có. */
    @Column(name = "name_vi", length = 255)
    private String nameVi;

    /** V2.11 dòng 4: mô tả tiếng Việt do AI Service dịch (tối đa 5000 ký tự, seeder kiểm); null = chưa có. */
    @Column(name = "description_vi", columnDefinition = "TEXT")
    private String descriptionVi;

    /** Một trong 5 tên tiếng Việt (F.8); seeder kiểm tra. */
    @Column(name = "category", nullable = false, length = 100)
    private String category;

    @Column(name = "source_cost_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal sourceCostUsd;

    /** Giá bán gợi ý của CJ (F.10: thường cao bất thường, người dùng xác nhận lại khi chọn bán). */
    @Column(name = "suggested_price_usd", nullable = false, precision = 10, scale = 2)
    private BigDecimal suggestedPriceUsd;

    @Column(name = "listed_num", nullable = false)
    private Integer listedNum;

    /** Điểm tính sẵn bằng đúng công thức C.1, đã loại chính sản phẩm khỏi tập so sánh. */
    @Column(name = "overall_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal overallScore;

    @Column(name = "competitiveness_score", nullable = false, precision = 5, scale = 2)
    private BigDecimal competitivenessScore;

    /** V2.5 dòng 11: ảnh chính của sản phẩm trên CJ (https). Null = giao diện dùng ảnh minh họa theo danh mục. */
    @Column(name = "image_url", length = 1000)
    private String imageUrl;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    /** V2.11 dòng 4, 5: tên đang hiển thị và tên dùng khi #51 tạo sản phẩm (tiếng Việt nếu có, không thì bản gốc). */
    public String displayName() {
        return nameVi != null ? nameVi : name;
    }

    /** Như displayName() cho mô tả. */
    public String displayDescription() {
        return descriptionVi != null ? descriptionVi : description;
    }

    /**
     * Chép các trường dữ liệu từ bản trong file seed (cùng referenceId, đã kiểm tra và làm tròn bởi CatalogSeeder)
     * và trả về tên các trường đã đổi; rỗng = không đổi gì, Hibernate không sinh UPDATE.
     * Không đổi id (đường dẫn #50, #51 giữ nguyên), referenceId, createdAt. Số so bằng compareTo để 61.2 và 61.20
     * không bị coi là khác.
     */
    public List<String> syncFrom(CatalogProduct seed) {
        if (!Objects.equals(referenceId, seed.referenceId)) {
            throw new IllegalArgumentException("referenceId khác nhau: " + referenceId + " / " + seed.referenceId);
        }
        List<String> changed = new ArrayList<>();
        if (!Objects.equals(name, seed.name)) {
            name = seed.name;
            changed.add("name");
        }
        if (!Objects.equals(description, seed.description)) {
            description = seed.description;
            changed.add("description");
        }
        // V2.11 dòng 4: file thiếu khóa hoặc null thì seed.nameVi = null → ghi NULL như mọi trường khác
        if (!Objects.equals(nameVi, seed.nameVi)) {
            nameVi = seed.nameVi;
            changed.add("nameVi");
        }
        if (!Objects.equals(descriptionVi, seed.descriptionVi)) {
            descriptionVi = seed.descriptionVi;
            changed.add("descriptionVi");
        }
        if (!Objects.equals(category, seed.category)) {
            category = seed.category;
            changed.add("category");
        }
        if (differs(sourceCostUsd, seed.sourceCostUsd)) {
            sourceCostUsd = seed.sourceCostUsd;
            changed.add("sourceCostUsd");
        }
        if (differs(suggestedPriceUsd, seed.suggestedPriceUsd)) {
            suggestedPriceUsd = seed.suggestedPriceUsd;
            changed.add("suggestedPriceUsd");
        }
        if (!Objects.equals(listedNum, seed.listedNum)) {
            listedNum = seed.listedNum;
            changed.add("listedNum");
        }
        if (differs(overallScore, seed.overallScore)) {
            overallScore = seed.overallScore;
            changed.add("overallScore");
        }
        if (differs(competitivenessScore, seed.competitivenessScore)) {
            competitivenessScore = seed.competitivenessScore;
            changed.add("competitivenessScore");
        }
        if (!Objects.equals(imageUrl, seed.imageUrl)) {
            imageUrl = seed.imageUrl;
            changed.add("imageUrl");
        }
        return changed;
    }

    private static boolean differs(BigDecimal current, BigDecimal seed) {
        return current == null || seed == null ? current != seed : current.compareTo(seed) != 0;
    }
}
