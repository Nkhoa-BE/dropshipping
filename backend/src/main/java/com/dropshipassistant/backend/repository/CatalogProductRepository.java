package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.CatalogProduct;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;

/**
 * Kho sản phẩm tham khảo (#49, #50; Contract A.12). Chỉ đọc: không có API thêm/sửa/xóa,
 * chỉ CatalogSeeder gọi saveAll khi bảng trống hoặc khi đồng bộ theo file seed (V2.10, app.catalog.sync-on-startup).
 */
public interface CatalogProductRepository extends JpaRepository<CatalogProduct, Long> {

    /**
     * #49: lọc tùy chọn. Tham số null = không lọc. pattern đã thoát ! % _ bằng ký tự '!' ở service.
     * Không dùng dấu gạch ngược làm ký tự thoát: MySQL coi nó trong chuỗi là ký tự escape nên câu SQL dễ hỏng.
     * Không gọi LOWER(): cột dùng collation utf8mb4_0900_ai_ci nên LIKE đã không phân biệt hoa thường
     * và dấu ("nhan" khớp "Nhẫn"); bọc LOWER() chỉ làm mất khả năng dùng index mà không thêm gì.
     * Sort truyền từ service cho sort=score, sort=price. V2.11 dòng 4: q tìm cả name và name_vi.
     */
    @Query("""
            SELECT c FROM CatalogProduct c
            WHERE (:category IS NULL OR c.category = :category)
              AND (:pattern IS NULL OR c.name LIKE :pattern ESCAPE '!' OR c.nameVi LIKE :pattern ESCAPE '!')
            """)
    List<CatalogProduct> search(@Param("category") String category, @Param("pattern") String pattern, Sort sort);

    /**
     * #49 sort=name (V2.11 dòng 4): cùng điều kiện lọc với search, sắp theo tên đang hiển thị COALESCE(name_vi, name)
     * A–Z, trùng thì id tăng dần. Query riêng thay vì Sort: Sort của Spring Data chỉ nhận tên thuộc tính
     * (JpaSort.unsafe nhận biểu thức nhưng phụ thuộc cách Spring Data gắn bí danh), còn sắp trong Java không cho
     * cùng thứ tự với collation utf8mb4_0900_ai_ci (không phân biệt hoa thường/dấu) mà #49 dùng khi so khớp.
     */
    @Query("""
            SELECT c FROM CatalogProduct c
            WHERE (:category IS NULL OR c.category = :category)
              AND (:pattern IS NULL OR c.name LIKE :pattern ESCAPE '!' OR c.nameVi LIKE :pattern ESCAPE '!')
            ORDER BY COALESCE(c.nameVi, c.name) ASC, c.id ASC
            """)
    List<CatalogProduct> searchOrderByDisplayName(@Param("category") String category,
                                                  @Param("pattern") String pattern);

    /** Điểm của toàn kho, giảm dần: tính catalogRank không phụ thuộc bộ lọc và catalogSize trong một câu. */
    @Query("SELECT c.overallScore FROM CatalogProduct c ORDER BY c.overallScore DESC")
    List<BigDecimal> findAllScoresDesc();

    /**
     * V2.7: danh mục thật của Kho (V2.12: tối đa 15 tên F.8), SupplierSeeder ghi làm productCategories tham khảo của CJ.
     * Sắp theo tên để danh sách lưu ra giống nhau giữa các lần nạp.
     */
    @Query("SELECT DISTINCT c.category FROM CatalogProduct c ORDER BY c.category")
    List<String> findDistinctCategories();

    /** #50: rank một sản phẩm = 1 + số sản phẩm điểm lớn hơn (cùng định nghĩa với #49). */
    long countByOverallScoreGreaterThan(BigDecimal score);

    /** V2.15 #62: tra catalogId cho suggestedProducts[] theo referenceId (pid CJ) lúc lưu tin trả lời. */
    List<CatalogProduct> findByReferenceIdIn(Collection<String> referenceIds);
}
