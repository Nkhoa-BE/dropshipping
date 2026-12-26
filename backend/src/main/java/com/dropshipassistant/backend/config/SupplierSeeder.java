package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import com.dropshipassistant.backend.service.CjSupplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Bảo đảm nhà cung cấp hệ thống "CJ Dropshipping" tồn tại và có thông tin tham khảo (Contract V2.7, A.5).
 *
 * - CJ chưa có → tạo kèm thông tin tham khảo.
 * - CJ đã có mà productCategories TRỐNG → điền thông tin tham khảo, chỉ vào trường đang null (không ghi đè
 *   link/paymentMethods/supplyCapacity Admin đã nhập).
 * - CJ đã có productCategories → coi như Admin đã chăm sóc hồ sơ, không đụng gì.
 * Dùng productCategories làm dấu hiệu "đã điền" vì đó là trường seeder luôn điền khi Kho có dữ liệu; nếu Kho
 * đang trống thì để null, lần khởi động sau (khi Kho đã nạp) seeder thử lại.
 *
 * V2.12 dòng 5, F.11 (c): khi bật app.catalog.sync-on-startup, sau các bước trên còn BỔ SUNG vào productCategories
 * của CJ các danh mục của Kho mà danh sách chưa có (xem {@link #mergeCatalogCategories}). Cờ tắt thì giữ đúng hành
 * vi V2.7 ở trên.
 *
 * productCategories lấy DISTINCT category từ catalog_products (dữ liệu thật của Kho), không viết cứng tên danh mục,
 * để đổi file seed Kho thì danh mục CJ theo đúng dữ liệu. Vì vậy chạy SAU CatalogSeeder (@Order(2) so với
 * @Order(1)); không có @Order thì Spring không bảo đảm thứ tự hai runner. CatalogSeeder ghi trong transaction riêng
 * và đã commit khi runner này bắt đầu, nên findDistinctCategories đọc được Kho sau đồng bộ.
 *
 * Lỗi CSDL (ví dụ chưa chạy scripts/v26_supplier_migration.sql, cột user_id còn NOT NULL) làm khởi động thất bại
 * — đó là điều mong muốn để không chạy với lược đồ cũ.
 */
@Slf4j
@Component
@Order(2)
@RequiredArgsConstructor
public class SupplierSeeder implements ApplicationRunner {

    /** Giới hạn số phần tử productCategories (A.5), giống kiểm tra khi Admin nhập ở #55, #56. */
    static final int MAX_PRODUCT_CATEGORIES = 20;
    private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{M}+");
    private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {
    };

    private final SupplierRepository supplierRepository;
    private final CatalogProductRepository catalogProductRepository;
    private final JsonMapper jsonMapper;

    /** V2.12 dòng 5: cùng cờ với CatalogSeeder; bật thì bổ sung danh mục mới của Kho cho CJ. */
    @Value("${app.catalog.sync-on-startup:false}")
    private boolean syncOnStartup;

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
        if (isEmptyJsonArray(cj.getProductCategories())) {
            fillReferenceInfo(cj);
            supplierRepository.save(cj);
            log.info("Đã bổ sung thông tin tham khảo cho nhà cung cấp hệ thống {}", CjSupplier.NAME);
            return;
        }
        if (!syncOnStartup) {
            log.info("Nhà cung cấp hệ thống {} đã có thông tin, bỏ qua", CjSupplier.NAME);
            return;
        }
        mergeCatalogCategories(cj);
    }

    /**
     * V2.12 dòng 5, F.11 (c). Thêm các danh mục của Kho mà productCategories chưa có, so khớp không phân biệt hoa
     * thường và dấu ({@link #matchKey}). Giữ nguyên thứ tự và cách viết của tên cũ (không xóa, không sửa tên Admin
     * đã nhập); tên mới thêm vào cuối theo thứ tự tên. Tối đa {@value #MAX_PRODUCT_CATEGORIES} phần tử: thừa thì log
     * WARN các tên không thêm được. Không có tên mới thì không ghi gì, nên chạy lại với cùng dữ liệu không đổi gì.
     * Chỉ đụng productCategories, các trường khác của CJ giữ nguyên.
     */
    private void mergeCatalogCategories(Supplier cj) {
        List<String> current;
        try {
            current = jsonMapper.readValue(cj.getProductCategories(), STRING_LIST);
        } catch (JacksonException ex) {
            log.warn("productCategories của {} không phải mảng chuỗi JSON, bỏ qua bước bổ sung danh mục: {}",
                    CjSupplier.NAME, cj.getProductCategories());
            return;
        }
        Set<String> seen = new HashSet<>();
        for (String name : current) {
            if (name != null) {
                seen.add(matchKey(name));
            }
        }
        // Kho trả theo collation MySQL; khóa so khớp gộp tên chỉ khác hoa thường/dấu để không thêm trùng
        Map<String, String> missing = new LinkedHashMap<>();
        for (String name : catalogProductRepository.findDistinctCategories()) {
            String key = matchKey(name);
            if (!seen.contains(key)) {
                missing.putIfAbsent(key, name.trim());
            }
        }
        if (missing.isEmpty()) {
            log.info("Nhà cung cấp hệ thống {} đã có đủ danh mục của Kho, không thêm tên nào", CjSupplier.NAME);
            return;
        }
        List<String> toAdd = missing.entrySet().stream()
                .sorted(Map.Entry.<String, String>comparingByKey().thenComparing(Map.Entry.comparingByValue()))
                .map(Map.Entry::getValue)
                .toList();
        int room = Math.max(0, MAX_PRODUCT_CATEGORIES - current.size());
        List<String> added = toAdd.subList(0, Math.min(room, toAdd.size()));
        List<String> skipped = toAdd.subList(added.size(), toAdd.size());
        if (!skipped.isEmpty()) {
            log.warn("productCategories của {} đã đủ {} tên, không thêm được {} danh mục của Kho: {}",
                    CjSupplier.NAME, MAX_PRODUCT_CATEGORIES, skipped.size(), skipped);
        }
        if (added.isEmpty()) {
            return;
        }
        List<String> merged = new ArrayList<>(current);
        merged.addAll(added);
        cj.setProductCategories(jsonMapper.writeValueAsString(merged));
        supplierRepository.save(cj);
        log.info("Đã thêm {} danh mục của Kho vào productCategories của {}: {}", added.size(), CjSupplier.NAME, added);
    }

    /**
     * Khóa so khớp tên danh mục: cắt khoảng trắng hai đầu, bỏ dấu (NFD rồi bỏ dấu kết hợp), đ/Đ → d, chữ thường.
     * Gần với collation utf8mb4_0900_ai_ci của MySQL cho tên tiếng Việt. Cũng dùng làm thứ tự cho tên mới.
     */
    static String matchKey(String name) {
        String noMarks = COMBINING_MARKS.matcher(Normalizer.normalize(name.trim(), Normalizer.Form.NFD)).replaceAll("");
        return noMarks.replace('đ', 'd').replace('Đ', 'd').toLowerCase(Locale.ROOT);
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
