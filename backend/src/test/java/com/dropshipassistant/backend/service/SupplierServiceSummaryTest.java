package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.repository.IdCount;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Kiểm tra #9 kèm productCount (Contract A.5, dòng 14): đếm theo nhà cung cấp, chưa gắn thì 0, giữ thứ tự. */
class SupplierServiceSummaryTest {

    record Count(Long getId, Long getTotal) implements IdCount { }

    @Test
    void findAllSummary_countsPerSupplier_zeroWhenUnlinked() {
        SupplierRepository supplierRepository = mock(SupplierRepository.class);
        ProductSupplierRepository psRepository = mock(ProductSupplierRepository.class);
        SupplierService service = new SupplierService(supplierRepository, mock(UserRepository.class), psRepository);
        when(supplierRepository.findByUserIdOrderByCreatedAtDescIdDesc(7L)).thenReturn(List.of(
                Supplier.builder().id(5L).name("Xưởng A").build(),
                Supplier.builder().id(2L).name("Kho B").build()));
        when(psRepository.countPerSupplier(7L)).thenReturn(List.of(new Count(2L, 3L)));

        List<SupplierSummaryResponse> result = service.findAllSummary(7L);

        assertThat(result).extracting(SupplierSummaryResponse::id).containsExactly(5L, 2L);
        assertThat(result).extracting(SupplierSummaryResponse::productCount).containsExactly(0L, 3L);
    }
}
