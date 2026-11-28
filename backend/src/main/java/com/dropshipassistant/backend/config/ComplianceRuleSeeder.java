package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.dto.compliance.ComplianceRuleRequest;
import com.dropshipassistant.backend.entity.ComplianceRule;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.ComplianceRuleRepository;
import com.dropshipassistant.backend.service.ComplianceRuleValidator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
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
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Nạp bộ quy tắc tuân thủ khi ứng dụng khởi động (Contract A.3, V2.2 #7).
 * - Bảng trống: nạp cả file.
 * - Bảng đã có dữ liệu, app.compliance.sync-on-startup=false (mặc định): bỏ qua, như trước V2.10.
 * - Bảng đã có dữ liệu, app.compliance.sync-on-startup=true (V2.10): đồng bộ theo ruleCode.
 *   - Quy tắc có trong file và trong bảng: ghi đè 8 trường nội dung (name, ruleType, keywords, fields, exceptions,
 *     severity, message, legalReference) nếu khác. Quản trị viên đã sửa quy tắc đó qua #42 thì cũng bị ghi đè
 *     (phương án 2A); trước khi ghi, log WARN từng trường cũ → mới để khôi phục được từ log.
 *   - {@code active} không có trong file seed nên không bị đổi: quy tắc quản trị viên đã tắt vẫn tắt.
 *   - Quy tắc chỉ có trong file: thêm, active = true.
 *   - Quy tắc chỉ có trong bảng (quản trị viên tự tạo): giữ nguyên.
 *   Chạy lại với cùng file thì không đổi gì.
 * File seed sai (kể cả khi đồng bộ) thì dừng khởi động, không nạp hay sửa dòng nào, để không chạy hệ thống với bộ
 * quy tắc thiếu hoặc lẫn bản cũ và bản mới. Mọi thao tác ghi nằm trong một transaction.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ComplianceRuleSeeder implements ApplicationRunner {

    private final ComplianceRuleRepository complianceRuleRepository;
    private final ComplianceRuleValidator complianceRuleValidator;
    private final JsonMapper jsonMapper;
    private final ResourceLoader resourceLoader;
    private final PlatformTransactionManager transactionManager;

    @Value("${app.compliance.seed-file}")
    private String seedFile;

    /** V2.10: true → đồng bộ file seed vào bảng đã có dữ liệu. Mặc định false để giữ hành vi cũ. */
    @Value("${app.compliance.sync-on-startup:false}")
    private boolean syncOnStartup;

    /** Kết quả đồng bộ; custom = quy tắc quản trị viên tự tạo (không có trong file), giữ nguyên. */
    record SyncResult(int added, int updated, int unchanged, List<String> custom) {
    }

    @Override
    public void run(ApplicationArguments args) {
        long existing = complianceRuleRepository.count();
        if (existing > 0 && !syncOnStartup) {
            log.info("Bảng compliance_rules đã có {} quy tắc, bỏ qua bước nạp seed (app.compliance.sync-on-startup=false)",
                    existing);
            return;
        }

        List<ComplianceRule> seed = toEntities(readSeedFile());
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        if (existing == 0) {
            tx.executeWithoutResult(status -> complianceRuleRepository.saveAll(seed));
            log.info("Đã nạp {} quy tắc tuân thủ từ {}", seed.size(), seedFile);
            return;
        }
        SyncResult r = tx.execute(status -> sync(seed));
        log.info("Đồng bộ quy tắc tuân thủ từ {}: thêm {}, cập nhật {}, bỏ qua {} (không đổi {}, quy tắc tự tạo giữ "
                        + "nguyên {}{})", seedFile, r.added(), r.updated(), r.unchanged() + r.custom().size(),
                r.unchanged(), r.custom().size(), r.custom().isEmpty() ? "" : ": " + r.custom());
    }

    /** Kiểm tra toàn bộ file bằng đúng bộ kiểm tra của #41 trước khi ghi; sai → IllegalStateException (dừng khởi động). */
    private List<ComplianceRule> toEntities(List<ComplianceRuleRequest> requests) {
        Set<String> ruleCodes = new HashSet<>();
        List<ComplianceRule> rules = new ArrayList<>();
        for (int i = 0; i < requests.size(); i++) {
            ComplianceRuleRequest request = requests.get(i);
            String label = "Quy tắc thứ " + (i + 1) + " (" + (request == null ? null : request.ruleCode()) + ")";
            if (request == null) {
                throw new IllegalStateException(label + " trong file seed bị rỗng");
            }
            ComplianceRule rule;
            try {
                rule = complianceRuleValidator.toNewEntity(request);
            } catch (BusinessException ex) {
                throw new IllegalStateException(label + " trong file seed không hợp lệ: " + ex.getMessage(), ex);
            }
            if (!ruleCodes.add(rule.getRuleCode())) {
                throw new IllegalStateException(label + " bị trùng ruleCode trong file seed");
            }
            rules.add(rule);
        }
        return rules;
    }

    /** Chạy trong transaction của run(). */
    private SyncResult sync(List<ComplianceRule> seed) {
        Map<String, ComplianceRule> current = complianceRuleRepository.findAll().stream()
                .collect(Collectors.toMap(ComplianceRule::getRuleCode, Function.identity()));
        List<ComplianceRule> toSave = new ArrayList<>();
        int added = 0;
        int updated = 0;
        int unchanged = 0;
        for (ComplianceRule s : seed) {
            ComplianceRule c = current.remove(s.getRuleCode());
            if (c == null) {
                toSave.add(s);
                added++;
                log.info("Quy tắc {}: thêm từ file seed", s.getRuleCode());
                continue;
            }
            Map<String, String[]> changes = overwrite(c, s);
            if (changes.isEmpty()) {
                unchanged++;
                continue;
            }
            toSave.add(c);
            updated++;
            changes.forEach((field, oldNew) -> log.warn("Quy tắc {}: seed ghi đè {}: {} → {}",
                    c.getRuleCode(), field, oldNew[0], oldNew[1]));
        }
        if (!toSave.isEmpty()) {
            complianceRuleRepository.saveAll(toSave);
        }
        return new SyncResult(added, updated, unchanged, List.copyOf(new TreeSet<>(current.keySet())));
    }

    /**
     * Ghi 8 trường nội dung của seed vào quy tắc đang có, trả về trường đã đổi → [cũ, mới]; không đổi active.
     * Cột JSON so theo danh sách đã đọc ra chứ không so chuỗi: MySQL trả JSON dạng ["a", "b"] (có dấu cách) còn
     * validator ghi ["a","b"], so chuỗi thì lần nào cũng thấy khác. Danh sách rỗng coi như null (cùng quy ước #41).
     */
    private Map<String, String[]> overwrite(ComplianceRule rule, ComplianceRule seed) {
        Map<String, String[]> changes = new LinkedHashMap<>();
        if (!Objects.equals(rule.getName(), seed.getName())) {
            changes.put("name", new String[]{rule.getName(), seed.getName()});
            rule.setName(seed.getName());
        }
        if (rule.getRuleType() != seed.getRuleType()) {
            changes.put("ruleType", new String[]{String.valueOf(rule.getRuleType()), String.valueOf(seed.getRuleType())});
            rule.setRuleType(seed.getRuleType());
        }
        if (!Objects.equals(list(rule.getKeywords()), list(seed.getKeywords()))) {
            changes.put("keywords", new String[]{rule.getKeywords(), seed.getKeywords()});
            rule.setKeywords(seed.getKeywords());
        }
        if (!Objects.equals(list(rule.getFields()), list(seed.getFields()))) {
            changes.put("fields", new String[]{rule.getFields(), seed.getFields()});
            rule.setFields(seed.getFields());
        }
        if (!Objects.equals(list(rule.getExceptions()), list(seed.getExceptions()))) {
            changes.put("exceptions", new String[]{rule.getExceptions(), seed.getExceptions()});
            rule.setExceptions(seed.getExceptions());
        }
        if (rule.getSeverity() != seed.getSeverity()) {
            changes.put("severity", new String[]{String.valueOf(rule.getSeverity()), String.valueOf(seed.getSeverity())});
            rule.setSeverity(seed.getSeverity());
        }
        if (!Objects.equals(rule.getMessage(), seed.getMessage())) {
            changes.put("message", new String[]{rule.getMessage(), seed.getMessage()});
            rule.setMessage(seed.getMessage());
        }
        if (!Objects.equals(rule.getLegalReference(), seed.getLegalReference())) {
            changes.put("legalReference", new String[]{rule.getLegalReference(), seed.getLegalReference()});
            rule.setLegalReference(seed.getLegalReference());
        }
        return changes;
    }

    private List<String> list(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        List<String> values = jsonMapper.readValue(json, new TypeReference<List<String>>() { });
        return values == null || values.isEmpty() ? null : values;
    }

    private List<ComplianceRuleRequest> readSeedFile() {
        Resource resource = resourceLoader.getResource(seedFile);
        if (!resource.exists()) {
            throw new IllegalStateException("Không tìm thấy file seed quy tắc tuân thủ: " + seedFile);
        }
        try (InputStream in = resource.getInputStream()) {
            List<ComplianceRuleRequest> requests =
                    jsonMapper.readValue(in, new TypeReference<List<ComplianceRuleRequest>>() { });
            if (requests == null || requests.isEmpty()) {
                throw new IllegalStateException("File seed quy tắc tuân thủ không có quy tắc nào: " + seedFile);
            }
            return requests;
        } catch (IOException | JacksonException ex) {
            throw new IllegalStateException("Không đọc được file seed quy tắc tuân thủ: " + seedFile, ex);
        }
    }
}
