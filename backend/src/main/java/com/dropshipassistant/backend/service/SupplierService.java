package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.supplier.SupplierDetailResponse;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.IdCount;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Phía USER của nhà cung cấp dùng chung (Contract V2.6): chỉ xem (#9, #52) và chọn khi gắn nguồn (#12).
 * Tạo/sửa/ngừng sử dụng chuyển sang AdminSupplierService; #8, #10, #11 bị bỏ.
 *
 * Quyết định kỹ thuật: productCount chỉ đếm sản phẩm CỦA NGƯỜI GỌI, không lộ việc người bán khác dùng nhà cung
 * cấp nào (dữ liệu kinh doanh riêng). #52 cho xem nhà cung cấp đã ngừng khi người gọi còn liên kết, để màn hình
 * nguồn hàng cũ vẫn mở được chi tiết; các trường hợp khác trả 404 như không tồn tại (cùng nguyên tắc A.2).
 */
@Service
@RequiredArgsConstructor
public class SupplierService {

    static final String NOT_FOUND = "Không tìm thấy nhà cung cấp";
    static final String INACTIVE = "Nhà cung cấp đã ngừng sử dụng";

    private final SupplierRepository supplierRepository;
    private final ProductSupplierRepository productSupplierRepository;

    /** #9: 2 truy vấn cho cả danh sách (nhà cung cấp active, đếm GROUP BY); chưa gắn sản phẩm nào là 0. */
    @Transactional(readOnly = true)
    public List<SupplierSummaryResponse> findActiveSummary(Long userId) {
        Map<Long, Long> counts = toMap(productSupplierRepository.countPerSupplier(userId));
        return supplierRepository.findByActiveTrueOrderByNameAscIdAsc().stream()
                .map(s -> SupplierSummaryResponse.forUser(s, counts.getOrDefault(s.getId(), 0L)))
                .toList();
    }

    /** #52: active → luôn xem được; đã ngừng → chỉ khi người gọi còn sản phẩm gắn; còn lại 404. */
    @Transactional(readOnly = true)
    public SupplierDetailResponse findDetail(Long userId, Long supplierId) {
        Supplier supplier = supplierRepository.findById(supplierId)
                .orElseThrow(() -> BusinessException.notFound(NOT_FOUND));
        long productCount = productSupplierRepository.countBySupplierIdAndProductUserId(supplierId, userId);
        if (!Boolean.TRUE.equals(supplier.getActive()) && productCount == 0) {
            throw BusinessException.notFound(NOT_FOUND);
        }
        return SupplierDetailResponse.forUser(supplier, productCount);
    }

    /**
     * #12: nhà cung cấp phải tồn tại (404) và đang dùng (400 INVALID_STATE). Không còn kiểm tra sở hữu vì nhà
     * cung cấp dùng chung; kiểm tra sở hữu SẢN PHẨM vẫn ở ProductSupplierService.
     */
    Supplier getActiveSupplier(Long supplierId) {
        Supplier supplier = supplierRepository.findById(supplierId)
                .orElseThrow(() -> BusinessException.notFound(NOT_FOUND));
        if (!Boolean.TRUE.equals(supplier.getActive())) {
            throw BusinessException.invalidState(INACTIVE);
        }
        return supplier;
    }

    static Map<Long, Long> toMap(List<IdCount> rows) {
        Map<Long, Long> counts = new HashMap<>();
        for (IdCount row : rows) {
            counts.put(row.getId(), row.getTotal());
        }
        return counts;
    }
}
