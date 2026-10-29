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
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Nạp bộ quy tắc tuân thủ ban đầu khi ứng dụng khởi động (Contract A.3, V2.2 #7).
 * Chỉ nạp khi bảng compliance_rules đang trống. File seed sai thì dừng khởi động,
 * không nạp một phần, để không chạy hệ thống với bộ quy tắc thiếu.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ComplianceRuleSeeder implements ApplicationRunner {

    private final ComplianceRuleRepository complianceRuleRepository;
    private final ComplianceRuleValidator complianceRuleValidator;
    private final JsonMapper jsonMapper;
    private final ResourceLoader resourceLoader;

    @Value("${app.compliance.seed-file}")
    private String seedFile;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        long existing = complianceRuleRepository.count();
        if (existing > 0) {
            log.info("Bảng compliance_rules đã có {} quy tắc, bỏ qua bước nạp seed", existing);
            return;
        }

        List<ComplianceRuleRequest> requests = readSeedFile();

        Set<String> ruleCodes = new HashSet<>();
        List<ComplianceRule> rules = new ArrayList<>();
        for (int i = 0; i < requests.size(); i++) {
            ComplianceRuleRequest request = requests.get(i);
            String label = "Quy tắc thứ " + (i + 1) + " (" + request.ruleCode() + ")";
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

        complianceRuleRepository.saveAll(rules);
        log.info("Đã nạp {} quy tắc tuân thủ từ {}", rules.size(), seedFile);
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
