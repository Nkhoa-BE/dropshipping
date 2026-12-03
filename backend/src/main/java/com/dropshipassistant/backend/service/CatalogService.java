package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.catalog.AdoptCatalogRequest;
import com.dropshipassistant.backend.dto.catalog.CatalogDetailResponse;
import com.dropshipassistant.backend.dto.catalog.CatalogItemResponse;
import com.dropshipassistant.backend.dto.catalog.CatalogListResponse;
import com.dropshipassistant.backend.dto.product.ProductResponse;
import com.dropshipassistant.backend.entity.CatalogProduct;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductSupplier;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.repository.ProductReference;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Kho sản phẩm tham khảo: #49 danh sách, #50 chi tiết, #51 chọn bán (Contract A.12, UC35, UC36).
 */
@Service
@RequiredArgsConstructor
public class CatalogService {

    static final String ALREADY_ADOPTED = "Sản phẩm này đã có trong danh sách của bạn";
    /** V2.11 dòng 4: sort=name sắp theo tên đang hiển thị, dùng query riêng (CatalogProductRepository). */
    static final String SORT_NAME = "name";

    private final CatalogProductRepository catalogProductRepository;
    private final ProductRepository productRepository;
    private final SupplierRepository supplierRepository;
    private final ProductSupplierRepository productSupplierRepository;
    private final UserRepository userRepository;
    private final CatalogPricing pricing;

    /**
     * #49: đúng 3 truy vấn bất kể số dòng (danh sách đã lọc, điểm toàn kho, sản phẩm đã chọn của người dùng).
     * Kho chỉ vài trăm dòng (V2.12: 132) nên tính hạng trong Java thay vì window function RANK() của MySQL: JPQL không hỗ trợ
     * RANK(), dùng native query thì mất kiểm tra kiểu của JPQL mà không nhanh hơn đáng kể.
     */
    @Transactional(readOnly = true)
    public CatalogListResponse list(Long userId, String category, String q, String sort) {
        String categoryFilter = blankToNull(category);
        String pattern = toLikePattern(q);
        List<CatalogProduct> rows = SORT_NAME.equals(sort)
                ? catalogProductRepository.searchOrderByDisplayName(categoryFilter, pattern)
                : catalogProductRepository.search(categoryFilter, pattern, toSort(sort));
        List<BigDecimal> scoresDesc = catalogProductRepository.findAllScoresDesc();

        Map<String, Long> adopted = new HashMap<>();
        for (ProductReference ref : productRepository.findReferencesByUserId(userId)) {
            adopted.put(ref.getReferenceId(), ref.getProductId());
        }

        List<CatalogItemResponse> items = rows.stream()
                .map(c -> CatalogItemResponse.from(c,
                        pricing.toVnd(c.getSuggestedPriceUsd()), pricing.toVnd(c.getSourceCostUsd()),
                        rankOf(scoresDesc, c.getOverallScore()), adopted.get(c.getReferenceId())))
                .toList();
        return new CatalogListResponse(scoresDesc.size(), pricing.usdVndRate(), pricing.rateDate(), items);
    }

    /** #50. Không tồn tại → 404. */
    @Transactional(readOnly = true)
    public CatalogDetailResponse detail(Long userId, Long catalogId) {
        CatalogProduct c = getCatalogProduct(catalogId);
        long rank = 1 + catalogProductRepository.countByOverallScoreGreaterThan(c.getOverallScore());
        Long adoptedProductId = productRepository.findByUserIdAndReferenceId(userId, c.getReferenceId())
                .map(Product::getId).orElse(null);
        return CatalogDetailResponse.from(c, pricing.toVnd(c.getSuggestedPriceUsd()),
                pricing.toVnd(c.getSourceCostUsd()), rank, adoptedProductId, pricing.usdVndRate(), pricing.rateDate());
    }

    /**
     * #51: một giao dịch cho cả 3 bước (Product, nhà cung cấp CJ, Product Source); lỗi ở bước nào cũng rollback.
     * Không gọi apply-cost (#16): cost để null, người dùng tự chọn giá vốn (V2.5 dòng 9).
     * Chống chọn trùng hai lớp: kiểm tra trước để trả câu báo rõ ràng; UNIQUE(user_id, reference_id) chặn
     * trường hợp hai request đến cùng lúc (cả hai qua được bước kiểm tra), bắt lỗi đó và trả cùng câu 409.
     */
    @Transactional
    public ProductResponse adopt(Long userId, Long catalogId, AdoptCatalogRequest request) {
        CatalogProduct c = getCatalogProduct(catalogId);
        if (productRepository.existsByUserIdAndReferenceId(userId, c.getReferenceId())) {
            throw BusinessException.conflict(ALREADY_ADOPTED);
        }

        BigDecimal price = request != null && request.price() != null
                ? request.price()
                : pricing.toVnd(c.getSuggestedPriceUsd());
        User user = userRepository.getReferenceById(userId);

        Product product;
        try {
            // saveAndFlush để lỗi UNIQUE xuất hiện ngay tại đây (bắt được), không phải lúc commit sau khi đã trả về
            product = productRepository.saveAndFlush(Product.builder()
                    .user(user)
                    // V2.11 dòng 5: tên, mô tả tiếng Việt nếu Kho có, không có thì bản gốc tiếng Anh
                    .name(c.displayName())
                    .price(price)
                    .description(c.displayDescription())
                    .category(c.getCategory())
                    .referenceId(c.getReferenceId())
                    .build());
        } catch (DataIntegrityViolationException ex) {
            throw BusinessException.conflict(ALREADY_ADOPTED);
        }

        // V2.6: một nhà cung cấp CJ dùng chung cho mọi người bán (SupplierSeeder tạo sẵn khi khởi động).
        // Vẫn tạo nếu thiếu (ví dụ bảng bị xóa tay khi Backend đang chạy) thay vì báo lỗi cho người bán;
        // không kiểm tra active vì CJ không ngừng sử dụng được (#57 chặn).
        Supplier cj = supplierRepository.findByName(CjSupplier.NAME)
                .orElseGet(() -> supplierRepository.saveAndFlush(CjSupplier.newEntity()));

        productSupplierRepository.save(ProductSupplier.builder()
                .product(product)
                .supplier(cj)
                .sourcePrice(pricing.toVnd(c.getSourceCostUsd()))
                .build());

        return ProductResponse.from(product);
    }

    /**
     * Hạng = 1 + số sản phẩm điểm LỚN HƠN (bằng điểm thì cùng hạng: 1, 1, 3), cùng định nghĩa với A.3.
     * Danh sách đã giảm dần nên dừng ở phần tử đầu tiên không lớn hơn. compareTo vì 78.4 và 78.40 phải bằng nhau.
     */
    static long rankOf(List<BigDecimal> scoresDesc, BigDecimal score) {
        long greater = 0;
        for (BigDecimal s : scoresDesc) {
            if (s.compareTo(score) <= 0) {
                break;
            }
            greater++;
        }
        return greater + 1;
    }

    /**
     * Trùng giá trị sắp xếp thì id tăng dần (A.12) để thứ tự ổn định giữa các lần gọi.
     * sort=name không đi qua Sort (list() gọi searchOrderByDisplayName); nhánh "name" ở đây chỉ để giữ một chỗ kiểm
     * tra giá trị hợp lệ.
     */
    static Sort toSort(String sort) {
        Sort byId = Sort.by(Sort.Direction.ASC, "id");
        if (sort == null || sort.isBlank() || sort.equals("score")) {
            return Sort.by(Sort.Direction.DESC, "overallScore").and(byId);
        }
        if (sort.equals("price")) {
            // Sắp theo USD cho ra cùng thứ tự với giá VND vì quy đổi là nhân một hằng số dương
            return Sort.by(Sort.Direction.ASC, "suggestedPriceUsd").and(byId);
        }
        if (sort.equals(SORT_NAME)) {
            return Sort.by(Sort.Direction.ASC, "name").and(byId);
        }
        throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Tham số sort chỉ nhận 'score', 'price' hoặc 'name'");
    }

    /**
     * Thoát ký tự đại diện của LIKE để người dùng gõ "50%" tìm đúng chữ "50%", không phải "50 + bất kỳ".
     * Thoát '!' trước, rồi mới tới '%' và '_', để không thoát hai lần.
     */
    static String toLikePattern(String q) {
        String value = blankToNull(q);
        if (value == null) {
            return null;
        }
        String escaped = value.replace("!", "!!").replace("%", "!%").replace("_", "!_");
        return "%" + escaped + "%";
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private CatalogProduct getCatalogProduct(Long catalogId) {
        return catalogProductRepository.findById(catalogId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy sản phẩm trong kho"));
    }
}
