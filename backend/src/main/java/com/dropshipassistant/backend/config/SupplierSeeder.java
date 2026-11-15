package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.repository.SupplierRepository;
import com.dropshipassistant.backend.service.CjSupplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tạo sẵn nhà cung cấp hệ thống "CJ Dropshipping" khi khởi động nếu chưa có (Contract V2.6), để #51 luôn có
 * nhà cung cấp dùng chung để gắn nguồn.
 *
 * Kiểm tra theo TÊN chứ không theo "bảng trống" như CatalogSeeder/ComplianceRuleSeeder: bảng suppliers có dữ
 * liệu do Admin nhập, CJ phải có kể cả khi bảng đã có nhà cung cấp khác. Chạy lại khi khởi động lần sau thì
 * existsByName = true nên không tạo trùng; UNIQUE(name) là lớp chặn cuối.
 * Không dừng khởi động khi lỗi vì không có dữ liệu đầu vào nào có thể sai (khác ComplianceRuleSeeder);
 * lỗi CSDL (ví dụ chưa chạy scripts/v26_supplier_migration.sql, cột user_id còn NOT NULL) vẫn làm khởi động
 * thất bại — đó là điều mong muốn để không chạy với lược đồ cũ.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SupplierSeeder implements ApplicationRunner {

    private final SupplierRepository supplierRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (supplierRepository.existsByName(CjSupplier.NAME)) {
            log.info("Nhà cung cấp hệ thống {} đã tồn tại, bỏ qua bước tạo", CjSupplier.NAME);
            return;
        }
        supplierRepository.save(CjSupplier.newEntity());
        log.info("Đã tạo nhà cung cấp hệ thống {}", CjSupplier.NAME);
    }
}
