package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import com.dropshipassistant.backend.service.CjSupplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;

/**
 * Bảo đảm nhà cung cấp hệ thống "CJ Dropshipping" tồn tại và có thông tin tham khảo (Contract V2.7).
 *
 * - CJ chưa có → tạo kèm thông tin tham khảo.
 * - CJ đã có mà productCategories TRỐNG → điền thông tin tham khảo, chỉ vào trường đang null (không ghi đè
 *   link/paymentMethods/supplyCapacity Admin đã nhập).
 * - CJ đã có productCategories → coi như Admin đã chăm sóc hồ sơ, không đụng gì.
 * Dùng productCategories làm dấu hiệu "đã điền" vì đó là trường seeder luôn điền khi Kho có dữ liệu; nếu Kho
 * đang trống thì để null, lần khởi động sau (khi Kho đã nạp) seeder thử lại.
 *
 * productCategories lấy DISTINCT category từ catalog_products (dữ liệu thật của Kho, CJ là nguồn của cả 49 sản
 * phẩm), không viết cứng 5 tên, để đổi file seed Kho thì danh mục CJ theo đúng dữ liệu. Vì vậy chạy SAU
 * CatalogSeeder (@Order(2) so với @Order(1)); không có @Order thì Spring không bảo đảm thứ tự hai runner.
 *
 * Lỗi CSDL (ví dụ chưa chạy scripts/v26_supplier_migration.sql, cột user_id còn NOT NULL) làm khởi động thất bại
 * — đó là điều mong muốn để không chạy với lược đồ cũ.
 */
@Slf4j
@Component
@Order(2)
@RequiredArgsConstructor
public class SupplierSeeder implements ApplicationRunner {

    private final SupplierRepository supplierRepository;
    private final CatalogProductRepository catalogProductRepository;
    private final JsonMapper jsonMapper;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Supplier cj = supplierRepository.findByName(CjSupplier.NAME).orElse(null);
        if (cj == null) {
            Supplier created = CjSupplier.newEntity();
            fillReferenceInfo(created);
            supplierRepository.save(created);
            log.info("Đã tạo nhà cung cấp hệ thống {} kèm thông tin tham khảo", CjSupplier.NAME);
            return;
        }
        if (!isEmptyJsonArray(cj.getProductCategories())) {
            log.info("Nhà cung cấp hệ thống {} đã có thông tin, bỏ qua", CjSupplier.NAME);
            return;
        }
        fillReferenceInfo(cj);
        supplierRepository.save(cj);
        log.info("Đã bổ sung thông tin tham khảo cho nhà cung cấp hệ thống {}", CjSupplier.NAME);
    }

    /** Chỉ điền trường đang trống; không đặt leadTimeDays, moq, ngân hàng, người liên hệ (không có nguồn thật). */
    private void fillReferenceInfo(Supplier s) {
        List<String> categories = catalogProductRepository.findDistinctCategories();
        if (isEmptyJsonArray(s.getProductCategories()) && !categories.isEmpty()) {
            s.setProductCategories(jsonMapper.writeValueAsString(categories));
        }
        if (s.getLink() == null) {
            s.setLink(CjSupplier.LINK);
        }
        if (isEmptyJsonArray(s.getPaymentMethods())) {
            s.setPaymentMethods(jsonMapper.writeValueAsString(List.of(CjSupplier.REFERENCE_PAYMENT_METHOD.name())));
        }
        if (s.getSupplyCapacity() == null) {
            s.setSupplyCapacity(CjSupplier.REFERENCE_SUPPLY_CAPACITY);
        }
    }

    /** null, chuỗi trống hoặc "[]" (kể cả có khoảng trắng do MySQL định dạng lại JSON) đều là trống. */
    static boolean isEmptyJsonArray(String json) {
        return json == null || json.isBlank() || json.replaceAll("\\s", "").equals("[]");
    }
}
