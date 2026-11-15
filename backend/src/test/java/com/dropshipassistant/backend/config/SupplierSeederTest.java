package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.repository.SupplierRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** V2.6: SupplierSeeder tạo "CJ Dropshipping" một lần; khởi động lại không tạo trùng. */
class SupplierSeederTest {

    @Test
    void createsCjOnce_restartDoesNotDuplicate() {
        SupplierRepository repo = mock(SupplierRepository.class);
        List<Supplier> table = new ArrayList<>();
        // Bảng giả: existsByName đọc đúng những gì seeder đã lưu ở lần chạy trước
        when(repo.existsByName("CJ Dropshipping"))
                .thenAnswer(inv -> table.stream().anyMatch(s -> s.getName().equals("CJ Dropshipping")));
        when(repo.save(any(Supplier.class))).thenAnswer(inv -> {
            Supplier s = inv.getArgument(0);
            table.add(s);
            return s;
        });
        SupplierSeeder seeder = new SupplierSeeder(repo);

        seeder.run(null);   // lần khởi động đầu
        seeder.run(null);   // khởi động lại

        ArgumentCaptor<Supplier> saved = ArgumentCaptor.forClass(Supplier.class);
        verify(repo, times(1)).save(saved.capture());
        assertThat(table).hasSize(1);
        assertThat(saved.getValue().getName()).isEqualTo("CJ Dropshipping");
        assertThat(saved.getValue().getLink()).isEqualTo("https://cjdropshipping.com");
        assertThat(saved.getValue().getActive()).isTrue();
    }
}
