package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.supplier.SupplierRequest;
import com.dropshipassistant.backend.dto.supplier.SupplierResponse;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.IdCount;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class SupplierService {

    private static final String DUPLICATE_NAME = "Tên nhà cung cấp đã tồn tại";

    private final SupplierRepository supplierRepository;
    private final UserRepository userRepository;
    private final ProductSupplierRepository productSupplierRepository;

    @Transactional
    public SupplierResponse create(Long userId, SupplierRequest request) {
        String name = request.name().trim();
        if (supplierRepository.existsByUserIdAndName(userId, name)) {
            throw BusinessException.conflict(DUPLICATE_NAME);
        }

        Supplier supplier = Supplier.builder()
                .user(userRepository.getReferenceById(userId))
                .name(name)
                .build();
        applyContact(supplier, request);
        return SupplierResponse.from(supplierRepository.save(supplier));
    }

    /**
     * #9 kèm productCount (Contract A.5, V2.4 dòng 14): 2 truy vấn cho cả danh sách
     * (nhà cung cấp, đếm GROUP BY), nhà cung cấp chưa gắn sản phẩm nào là 0.
     */
    @Transactional(readOnly = true)
    public List<SupplierSummaryResponse> findAllSummary(Long userId) {
        Map<Long, Long> counts = new HashMap<>();
        for (IdCount row : productSupplierRepository.countPerSupplier(userId)) {
            counts.put(row.getId(), row.getTotal());
        }
        return supplierRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(s -> SupplierSummaryResponse.from(s, counts.getOrDefault(s.getId(), 0L)))
                .toList();
    }

    @Transactional
    public SupplierResponse update(Long userId, Long supplierId, SupplierRequest request) {
        Supplier supplier = getOwnedSupplier(userId, supplierId);
        String name = request.name().trim();
        if (supplierRepository.existsByUserIdAndNameAndIdNot(userId, name, supplierId)) {
            throw BusinessException.conflict(DUPLICATE_NAME);
        }

        supplier.setName(name);
        applyContact(supplier, request);
        return SupplierResponse.from(supplierRepository.saveAndFlush(supplier));
    }

    @Transactional
    public void delete(Long userId, Long supplierId) {
        supplierRepository.delete(getOwnedSupplier(userId, supplierId));
    }

    Supplier getOwnedSupplier(Long userId, Long supplierId) {
        return supplierRepository.findByIdAndUserId(supplierId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy nhà cung cấp"));
    }

    private void applyContact(Supplier supplier, SupplierRequest request) {
        supplier.setPhone(blankToNull(request.phone()));
        String email = blankToNull(request.email());
        supplier.setEmail(email == null ? null : email.toLowerCase(Locale.ROOT));
        supplier.setLink(blankToNull(request.link()));
        supplier.setAddress(blankToNull(request.address()));
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
