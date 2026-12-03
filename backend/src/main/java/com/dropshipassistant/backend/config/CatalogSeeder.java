package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.dto.catalog.CatalogSeedItem;
import com.dropshipassistant.backend.entity.CatalogProduct;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.service.CatalogPricing;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Nạp kho sản phẩm tham khảo khi khởi động (Contract A.12).
 * - Bảng trống: nạp cả file.
 * - Bảng đã có dữ liệu, app.catalog.sync-on-startup=false (mặc định): bỏ qua, như trước V2.10.
 * - Bảng đã có dữ liệu, app.catalog.sync-on-startup=true (V2.10): đồng bộ theo referenceId. Có trong file và trong
 *   bảng → cập nhật các trường dữ liệu nếu khác ({@link CatalogProduct#syncFrom}); chỉ có trong file → thêm;
 *   chỉ có trong bảng → giữ nguyên, log WARN (người bán có thể đã chọn sản phẩm đó). Không đụng products của
 *   người bán: sản phẩm chọn từ kho (#51) đã chép dữ liệu riêng. Chạy lại với cùng file thì không đổi gì.
 * Mọi thao tác ghi nằm trong một transaction: lỗi CSDL ở dòng nào cũng hoàn tác toàn bộ.
 *
 * File có bất kỳ dòng sai nào thì từ chối cả file (không nạp, không đồng bộ dòng nào) và log ERROR liệt kê MỌI dòng
 * sai, để Duy sửa một lần thay vì sửa từng lỗi rồi chạy lại.
 *
 * Khác ComplianceRuleSeeder (dừng khởi động): kho chỉ là điểm bắt đầu tùy chọn, thiếu kho thì người dùng
 * vẫn tự nhập sản phẩm (#3) và mọi chức năng khác chạy bình thường; còn thiếu bộ quy tắc tuân thủ thì
 * kết quả kiểm tra sai. Phương án dừng khởi động an toàn hơn về dữ liệu nhưng một file seed lỗi sẽ làm
 * hỏng cả buổi demo.
 *
 * @Order(1) (V2.7): phải chạy trước SupplierSeeder (@Order(2)), vì seeder đó lấy danh mục thật của Kho làm
 * productCategories tham khảo của CJ Dropshipping.
 */
@Slf4j
@Component
@Order(1)
@RequiredArgsConstructor
public class CatalogSeeder implements ApplicationRunner {

    /** 15 tên danh mục hợp lệ (F.8, V2.12 dòng 2), khai báo ở {@link CatalogCategories}. */
    static final Set<String> CATEGORIES = Set.copyOf(CatalogCategories.ALL);
    /** Giới hạn của #3/#6, để sản phẩm tạo từ kho vẫn sửa được bằng #6 mà không bị báo lỗi độ dài. */
    static final int MAX_NAME = 255;
    static final int MAX_DESCRIPTION = 5000;
    /** V2.11 dòng 4: cột name_vi VARCHAR(255). */
    static final int MAX_NAME_VI = 255;
    /** V2.11 dòng 4: khớp giới hạn description của Product (A.4) để #51 không lỗi khi chép mô tả tiếng Việt. */
    static final int MAX_DESCRIPTION_VI = 5000;
    private static final Pattern DIGITS = Pattern.compile("\\d+");
    static final int MAX_IMAGE_URL = 1000;
    private static final BigDecimal MAX_SCORE = BigDecimal.valueOf(100);

    private final CatalogProductRepository catalogProductRepository;
    private final CatalogPricing pricing;
    private final JsonMapper jsonMapper;
    private final ResourceLoader resourceLoader;
    private final PlatformTransactionManager transactionManager;

    @Value("${app.catalog.seed-file}")
    private String seedFile;

    /** V2.10: true → đồng bộ file seed vào bảng đã có dữ liệu. Mặc định false để giữ hành vi cũ. */
    @Value("${app.catalog.sync-on-startup:false}")
    private boolean syncOnStartup;

    /** Kết quả đồng bộ; fieldCounts: tên trường → số sản phẩm đổi trường đó. */
    record SyncResult(int added, int updated, int unchanged, List<String> notInFile, Map<String, Integer> fieldCounts) {
    }

    @Override
    public void run(ApplicationArguments args) {
        long existing = catalogProductRepository.count();
        if (existing > 0 && !syncOnStartup) {
            log.info("Bảng catalog_products đã có {} sản phẩm, bỏ qua bước nạp seed (app.catalog.sync-on-startup=false)",
                    existing);
            return;
        }
        List<CatalogProduct> seed;
        try {
            seed = toEntities(readSeedFile(), pricing);
        } catch (IllegalStateException ex) {
            if (existing == 0) {
                log.error("KHÔNG nạp kho sản phẩm tham khảo ({}), kho sẽ trống:\n{}", seedFile, ex.getMessage());
            } else {
                log.error("KHÔNG đồng bộ kho sản phẩm tham khảo ({}), giữ nguyên {} sản phẩm hiện có:\n{}",
                        seedFile, existing, ex.getMessage());
            }
            return;
        }
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        try {
            if (existing == 0) {
                tx.executeWithoutResult(status -> catalogProductRepository.saveAll(seed));
                log.info("Đã nạp {} sản phẩm kho tham khảo từ {}", seed.size(), seedFile);
            } else {
                SyncResult r = tx.execute(status -> sync(seed));
                log.info("Đồng bộ kho sản phẩm tham khảo từ {}: thêm {}, cập nhật {}, bỏ qua {} (không đổi {}, "
                                + "không còn trong file nên giữ nguyên {}); số sản phẩm đổi theo trường: {}",
                        seedFile, r.added(), r.updated(), r.unchanged() + r.notInFile().size(), r.unchanged(),
                        r.notInFile().size(), r.fieldCounts().isEmpty() ? "không có" : r.fieldCounts());
                if (!r.notInFile().isEmpty()) {
                    log.warn("{} sản phẩm trong catalog_products không còn trong file seed, giữ nguyên (không xóa vì "
                            + "người bán có thể đã chọn): {}", r.notInFile().size(), r.notInFile());
                }
            }
        } catch (RuntimeException ex) {
            // Kiểm tra file đã qua; lỗi ở đây là lỗi CSDL. Transaction đã hoàn tác, kho giữ như trước khi chạy.
            log.error("Lỗi khi ghi kho sản phẩm tham khảo từ {}, đã hoàn tác toàn bộ, không có dòng nào thay đổi",
                    seedFile, ex);
        }
    }

    /** Chạy trong transaction của run(). seed đã qua toEntities nên referenceId không trùng. */
    private SyncResult sync(List<CatalogProduct> seed) {
        Map<String, CatalogProduct> current = catalogProductRepository.findAll().stream()
                .collect(Collectors.toMap(CatalogProduct::getReferenceId, Function.identity()));
        List<CatalogProduct> toSave = new ArrayList<>();
        Map<String, Integer> fieldCounts = new LinkedHashMap<>();
        int added = 0;
        int updated = 0;
        int unchanged = 0;
        for (CatalogProduct s : seed) {
            CatalogProduct c = current.remove(s.getReferenceId());
            if (c == null) {
                toSave.add(s);
                added++;
                continue;
            }
            List<String> changed = c.syncFrom(s);
            if (changed.isEmpty()) {
                unchanged++;
            } else {
                toSave.add(c);
                updated++;
                changed.forEach(f -> fieldCounts.merge(f, 1, Integer::sum));
                log.debug("Kho {}: cập nhật {}", c.getReferenceId(), changed);
            }
        }
        if (!toSave.isEmpty()) {
            catalogProductRepository.saveAll(toSave);
        }
        return new SyncResult(added, updated, unchanged, List.copyOf(new TreeSet<>(current.keySet())), fieldCounts);
    }

    /**
     * Kiểm tra toàn bộ file rồi mới tạo entity; sai → IllegalStateException gồm mọi lỗi, mỗi lỗi một dòng.
     * Giá USD và điểm làm tròn HALF_UP 2 chữ số cho khớp DECIMAL(10,2), DECIMAL(5,2) (file của Duy có giá
     * trung bình như 0.835), cùng cách ResearchService xử lý điểm từ AI.
     */
    static List<CatalogProduct> toEntities(List<CatalogSeedItem> items, CatalogPricing pricing) {
        if (items == null || items.isEmpty()) {
            throw new IllegalStateException("File seed không có sản phẩm nào");
        }
        List<String> errors = new ArrayList<>();
        Set<String> seen = new HashSet<>();

        for (int i = 0; i < items.size(); i++) {
            CatalogSeedItem it = items.get(i);
            String label = "Dòng " + (i + 1) + (it == null ? "" : " (" + it.referenceId() + ")") + ": ";
            if (it == null) {
                errors.add(label + "dòng rỗng");
                continue;
            }
            String pid = it.referenceId() == null ? null : it.referenceId().trim();
            if (pid == null || pid.isEmpty()) {
                errors.add(label + "referenceId rỗng");
            } else if (!DIGITS.matcher(pid).matches()) {
                errors.add(label + "referenceId không phải chuỗi chữ số");
            } else if (!seen.add(pid)) {
                errors.add(label + "referenceId bị trùng");
            }
            if (it.name() == null || it.name().isBlank()) {
                errors.add(label + "name rỗng");
            } else if (it.name().trim().length() > MAX_NAME) {
                errors.add(label + "name quá " + MAX_NAME + " ký tự");
            }
            if (it.description() != null && it.description().length() > MAX_DESCRIPTION) {
                errors.add(label + "description quá " + MAX_DESCRIPTION + " ký tự");
            }
            if (!CATEGORIES.contains(it.category())) {
                errors.add(label + "category '" + it.category() + "' không thuộc " + CatalogCategories.ALL.size() + " danh mục " + CatalogCategories.ALL);
            }
            checkScore(errors, label, "overallScore", it.overallScore());
            checkScore(errors, label, "competitivenessScore", it.competitivenessScore());
            checkPrice(errors, label, "sourceCostUsd", it.sourceCostUsd(), pricing);
            checkPrice(errors, label, "suggestedPriceUsd", it.suggestedPriceUsd(), pricing);
            if (it.listedNum() == null || it.listedNum() < 0) {
                errors.add(label + "listedNum thiếu hoặc âm");
            }
            checkOptionalText(errors, label, "nameVi", it.nameVi(), MAX_NAME_VI);
            checkOptionalText(errors, label, "descriptionVi", it.descriptionVi(), MAX_DESCRIPTION_VI);
            String img = it.imageUrl();
            if (img != null && !img.isBlank()
                    && (!img.trim().startsWith("https://") || img.trim().length() > MAX_IMAGE_URL)) {
                errors.add(label + "imageUrl phải là liên kết https:// và tối đa " + MAX_IMAGE_URL + " ký tự");
            }
        }
        // Không kiểm "đuôi 00" (bỏ ở V2.5 dòng 11): pid CJ thật thường kết thúc bằng 00 (48/49 sản phẩm,
        // CJ trả pid dạng chuỗi nên không thể bị làm tròn phía ta).
        if (!errors.isEmpty()) {
            throw new IllegalStateException(String.join("\n", errors));
        }

        return items.stream().map(it -> CatalogProduct.builder()
                .referenceId(it.referenceId().trim())
                .name(it.name().trim())
                .description(it.description() == null || it.description().isBlank() ? null : it.description().trim())
                .category(it.category())
                .sourceCostUsd(scale2(it.sourceCostUsd()))
                .suggestedPriceUsd(scale2(it.suggestedPriceUsd()))
                .listedNum(it.listedNum())
                .overallScore(scale2(it.overallScore()))
                .competitivenessScore(scale2(it.competitivenessScore()))
                .imageUrl(it.imageUrl() == null || it.imageUrl().isBlank() ? null : it.imageUrl().trim())
                .nameVi(it.nameVi() == null ? null : it.nameVi().trim())
                .descriptionVi(it.descriptionVi() == null ? null : it.descriptionVi().trim())
                .build()).toList();
    }

    /**
     * V2.11 dòng 4: khóa tùy chọn. Thiếu hoặc null thì hợp lệ; có mặt thì cắt khoảng trắng hai đầu rồi mới kiểm,
     * rỗng (kể cả chuỗi chỉ có khoảng trắng) hoặc dài quá max → lỗi. Đếm độ dài theo ký tự như các trường khác.
     */
    private static void checkOptionalText(List<String> errors, String label, String field, String value, int max) {
        if (value == null) {
            return;
        }
        String trimmed = value.trim();
        if (trimmed.isEmpty()) {
            errors.add(label + field + " có mặt nhưng rỗng");
        } else if (trimmed.length() > max) {
            errors.add(label + field + " quá " + max + " ký tự");
        }
    }

    private static void checkScore(List<String> errors, String label, String field, BigDecimal score) {
        if (score == null || score.signum() < 0 || score.compareTo(MAX_SCORE) > 0) {
            errors.add(label + field + " thiếu hoặc ngoài 0–100: " + score);
        }
    }

    /** Kiểm tra trên giá đã làm tròn 2 chữ số, vì đó là giá thật được lưu và quy đổi. */
    private static void checkPrice(List<String> errors, String label, String field, BigDecimal usd,
                                   CatalogPricing pricing) {
        if (usd == null || scale2(usd).signum() <= 0) {
            errors.add(label + field + " thiếu hoặc ≤ 0: " + usd);
        } else if (pricing.toVnd(scale2(usd)).signum() == 0) {
            errors.add(label + field + " = " + usd + " USD quy đổi thành 0 ₫");
        }
    }

    private static BigDecimal scale2(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private List<CatalogSeedItem> readSeedFile() {
        Resource resource = resourceLoader.getResource(seedFile);
        if (!resource.exists()) {
            throw new IllegalStateException("Không tìm thấy file seed kho sản phẩm: " + seedFile);
        }
        try (InputStream in = resource.getInputStream()) {
            return jsonMapper.readValue(in, new TypeReference<List<CatalogSeedItem>>() { });
        } catch (IOException | JacksonException ex) {
            throw new IllegalStateException("Không đọc được file seed kho sản phẩm: " + ex.getMessage(), ex);
        }
    }
}
