package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/**
 * Nhà cung cấp dùng chung (V2.6): không còn truy vấn theo userId.
 * Các so sánh theo name/taxCode chạy trong MySQL nên dùng đúng collation của cột (không phân biệt hoa thường
 * và dấu), khớp với UNIQUE: kiểm tra trước trả 409 rõ ràng, UNIQUE chặn trường hợp hai request cùng lúc.
 */
public interface SupplierRepository extends JpaRepository<Supplier, Long> {

    /** #9: chỉ nhà cung cấp đang dùng, A–Z để người bán dễ chọn. */
    List<Supplier> findByActiveTrueOrderByNameAscIdAsc();

    /**
     * #53: lọc tùy chọn theo active và từ khóa (tên hoặc mã số thuế). Mới nhất trước, cùng cách #37, #40.
     * pattern đã thoát ký tự đại diện LIKE bằng '!' (CatalogService.toLikePattern).
     */
    @Query("""
            SELECT s FROM Supplier s
            WHERE (:active IS NULL OR s.active = :active)
              AND (:pattern IS NULL OR s.name LIKE :pattern ESCAPE '!' OR s.taxCode LIKE :pattern ESCAPE '!')
            ORDER BY s.createdAt DESC, s.id DESC
            """)
    List<Supplier> search(@Param("active") Boolean active, @Param("pattern") String pattern);

    /** #51 và SupplierSeeder: nhà cung cấp hệ thống "CJ Dropshipping". */
    Optional<Supplier> findByName(String name);

    boolean existsByName(String name);

    boolean existsByNameAndIdNot(String name, Long id);

    boolean existsByTaxCode(String taxCode);

    boolean existsByTaxCodeAndIdNot(String taxCode, Long id);
}
