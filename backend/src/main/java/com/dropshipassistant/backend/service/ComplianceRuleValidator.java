package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.compliance.ComplianceRuleRequest;
import com.dropshipassistant.backend.dto.compliance.ComplianceRuleUpdateRequest;
import com.dropshipassistant.backend.entity.ComplianceRule;
import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.regex.PatternSyntaxException;

/**
 * Kiểm tra và chuẩn hóa một quy tắc tuân thủ theo Contract A.3, A.9 (Admin), rồi tạo hoặc cập nhật entity.
 * Seeder, #41 (toNewEntity) và #42 (applyUpdate) đi qua CÙNG một hàm normalize, nên dữ liệu lưu nhất quán.
 * Mọi lỗi ném BusinessException(VALIDATION_ERROR) → 400.
 */
@Component
@RequiredArgsConstructor
public class ComplianceRuleValidator {

    private static final Pattern RULE_CODE = Pattern.compile("^[A-Z0-9_-]{1,50}$");
    private static final Set<String> ALLOWED_FIELDS = Set.of("title", "description", "keywords", "hashtags");

    private static final int MAX_NAME = 255;
    private static final int MAX_MESSAGE = 500;
    private static final int MAX_LEGAL_REFERENCE = 500;
    private static final int MAX_ITEMS = 50;
    private static final int MAX_KEYWORD = 100;
    private static final int MAX_REGEX = 200;
    private static final int MAX_EXCEPTION = 100;

    private final JsonMapper jsonMapper;

    public ComplianceRule toNewEntity(ComplianceRuleRequest request) {
        String ruleCode = request.ruleCode() == null ? null : request.ruleCode().trim();
        if (ruleCode == null || !RULE_CODE.matcher(ruleCode).matches()) {
            throw invalid("ruleCode phải gồm chữ in hoa, số, dấu gạch dưới hoặc gạch ngang, tối đa 50 ký tự");
        }
        Normalized n = normalize(request.name(), request.ruleType(), request.keywords(), request.fields(),
                request.exceptions(), request.severity(), request.message(), request.legalReference());

        ComplianceRule rule = ComplianceRule.builder().ruleCode(ruleCode).active(true).build();
        n.applyTo(rule);
        return rule;
    }

    /**
     * #42: PUT thay thế toàn bộ. ruleCode tùy chọn nhưng nếu gửi thì phải trùng mã hiện tại;
     * active bắt buộc. Kiểm tra hết rồi mới ghi vào entity, để lỗi không để lại entity sửa dở.
     */
    public void applyUpdate(ComplianceRule rule, ComplianceRuleUpdateRequest request) {
        if (request.ruleCode() != null && !request.ruleCode().trim().equals(rule.getRuleCode())) {
            throw invalid("ruleCode không được thay đổi");
        }
        if (request.active() == null) {
            throw invalid("active không được để trống");
        }
        Normalized n = normalize(request.name(), request.ruleType(), request.keywords(), request.fields(),
                request.exceptions(), request.severity(), request.message(), request.legalReference());
        n.applyTo(rule);
        rule.setActive(request.active());
    }

    private Normalized normalize(String rawName, RuleType ruleType, List<String> rawKeywords, List<String> rawFields,
                                 List<String> rawExceptions, RuleSeverity severity, String rawMessage,
                                 String rawLegalReference) {
        String name = requireText(rawName, "name", MAX_NAME);
        String message = requireText(rawMessage, "message", MAX_MESSAGE);
        if (ruleType == null) {
            throw invalid("ruleType chỉ nhận KEYWORD hoặc REGEX");
        }
        if (severity == null) {
            throw invalid("severity chỉ nhận WARNING hoặc ERROR");
        }
        List<String> keywords = normalizeKeywords(rawKeywords, ruleType);
        List<String> fields = normalizeFields(rawFields);
        List<String> exceptions = normalizeExceptions(rawExceptions);
        String legalReference = optionalText(rawLegalReference, "legalReference", MAX_LEGAL_REFERENCE);

        return new Normalized(name, ruleType,
                jsonMapper.writeValueAsString(keywords),
                fields == null ? null : jsonMapper.writeValueAsString(fields),
                exceptions == null ? null : jsonMapper.writeValueAsString(exceptions),
                severity, message, legalReference);
    }

    /** Giá trị đã kiểm tra và chuẩn hóa, sẵn sàng ghi vào entity (danh sách đã ở dạng JSON). */
    private record Normalized(String name, RuleType ruleType, String keywordsJson, String fieldsJson,
                              String exceptionsJson, RuleSeverity severity, String message, String legalReference) {
        void applyTo(ComplianceRule rule) {
            rule.setName(name);
            rule.setRuleType(ruleType);
            rule.setKeywords(keywordsJson);
            rule.setFields(fieldsJson);
            rule.setExceptions(exceptionsJson);
            rule.setSeverity(severity);
            rule.setMessage(message);
            rule.setLegalReference(legalReference);
        }
    }

    private List<String> normalizeKeywords(List<String> raw, RuleType ruleType) {
        if (raw == null || raw.isEmpty()) {
            throw invalid("keywords phải có ít nhất 1 phần tử");
        }
        if (raw.size() > MAX_ITEMS) {
            throw invalid("keywords tối đa " + MAX_ITEMS + " phần tử");
        }
        int maxLength = ruleType == RuleType.REGEX ? MAX_REGEX : MAX_KEYWORD;
        List<String> result = new ArrayList<>();
        for (String item : raw) {
            String value = nfcTrim(item);
            if (value == null) {
                throw invalid("keywords không được chứa phần tử rỗng");
            }
            if (value.length() > maxLength) {
                throw invalid((ruleType == RuleType.REGEX ? "Mẫu regex" : "Từ khóa")
                        + " tối đa " + maxLength + " ký tự: " + value);
            }
            if (ruleType == RuleType.REGEX) {
                try {
                    Pattern.compile(value);
                } catch (PatternSyntaxException ex) {
                    throw invalid("Mẫu regex không biên dịch được: " + value);
                }
            }
            result.add(value);
        }
        return result;
    }

    private List<String> normalizeFields(List<String> raw) {
        if (raw == null) {
            return null;
        }
        if (raw.isEmpty()) {
            throw invalid("fields không được là mảng rỗng; dùng null để áp dụng cả 4 trường");
        }
        Set<String> seen = new HashSet<>();
        List<String> result = new ArrayList<>();
        for (String item : raw) {
            String value = item == null ? null : item.trim();
            if (value == null || !ALLOWED_FIELDS.contains(value)) {
                throw invalid("fields chỉ nhận title, description, keywords, hashtags");
            }
            if (!seen.add(value)) {
                throw invalid("fields bị trùng giá trị: " + value);
            }
            result.add(value);
        }
        return result;
    }

    /** Rỗng hoặc không gửi → null (Contract A.9 dòng 11): một quy tắc không có ngoại lệ chỉ có một cách lưu. */
    private List<String> normalizeExceptions(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return null;
        }
        if (raw.size() > MAX_ITEMS) {
            throw invalid("exceptions tối đa " + MAX_ITEMS + " phần tử");
        }
        List<String> result = new ArrayList<>();
        for (String item : raw) {
            String value = nfcTrim(item);
            if (value == null) {
                throw invalid("exceptions không được chứa phần tử rỗng");
            }
            if (value.length() > MAX_EXCEPTION) {
                throw invalid("Cụm ngoại lệ tối đa " + MAX_EXCEPTION + " ký tự: " + value);
            }
            result.add(value);
        }
        return result;
    }

    private String requireText(String raw, String field, int maxLength) {
        String value = nfcTrim(raw);
        if (value == null) {
            throw invalid(field + " không được để trống");
        }
        if (value.length() > maxLength) {
            throw invalid(field + " tối đa " + maxLength + " ký tự");
        }
        return value;
    }

    private String optionalText(String raw, String field, int maxLength) {
        String value = nfcTrim(raw);
        if (value != null && value.length() > maxLength) {
            throw invalid(field + " tối đa " + maxLength + " ký tự");
        }
        return value;
    }

    /** Chuẩn hóa NFC rồi bỏ khoảng trắng hai đầu; chuỗi rỗng trả null. */
    private String nfcTrim(String raw) {
        if (raw == null) {
            return null;
        }
        String value = Normalizer.normalize(raw, Normalizer.Form.NFC).trim();
        return value.isEmpty() ? null : value;
    }

    private BusinessException invalid(String message) {
        return new BusinessException(ErrorCode.VALIDATION_ERROR, message);
    }
}
