package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.compliance.ComplianceRuleRequest;
import com.dropshipassistant.backend.entity.ComplianceRule;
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
 * Kiểm tra và chuẩn hóa một quy tắc tuân thủ theo Contract A.3 (Admin), rồi tạo entity.
 * Mọi lỗi ném BusinessException(VALIDATION_ERROR) để API #41/#42 sau này trả 400.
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

        String name = requireText(request.name(), "name", MAX_NAME);
        String message = requireText(request.message(), "message", MAX_MESSAGE);

        if (request.ruleType() == null) {
            throw invalid("ruleType chỉ nhận KEYWORD hoặc REGEX");
        }
        if (request.severity() == null) {
            throw invalid("severity chỉ nhận WARNING hoặc ERROR");
        }

        List<String> keywords = normalizeKeywords(request.keywords(), request.ruleType());
        List<String> fields = normalizeFields(request.fields());
        List<String> exceptions = normalizeExceptions(request.exceptions());

        String legalReference = optionalText(request.legalReference(), "legalReference", MAX_LEGAL_REFERENCE);

        return ComplianceRule.builder()
                .ruleCode(ruleCode)
                .name(name)
                .ruleType(request.ruleType())
                .keywords(jsonMapper.writeValueAsString(keywords))
                .fields(fields == null ? null : jsonMapper.writeValueAsString(fields))
                .exceptions(exceptions == null ? null : jsonMapper.writeValueAsString(exceptions))
                .severity(request.severity())
                .message(message)
                .legalReference(legalReference)
                .active(true)
                .build();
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

    private List<String> normalizeExceptions(List<String> raw) {
        if (raw == null) {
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
