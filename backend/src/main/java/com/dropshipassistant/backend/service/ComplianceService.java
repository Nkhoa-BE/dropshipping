package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.compliance.ComplianceCheckResponse;
import com.dropshipassistant.backend.dto.compliance.WarningDetail;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceRequest;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceResponse;
import com.dropshipassistant.backend.entity.ComplianceCheck;
import com.dropshipassistant.backend.entity.ComplianceRule;
import com.dropshipassistant.backend.entity.Content;
import com.dropshipassistant.backend.entity.enums.ComplianceStatus;
import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.ComplianceCheckRepository;
import com.dropshipassistant.backend.repository.ComplianceRuleRepository;
import com.dropshipassistant.backend.repository.ContentRepository;
import com.dropshipassistant.backend.util.ContentTextList;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * API #25 (kiểm tra tuân thủ) và #26 (lịch sử kiểm tra) — Contract A.10, C.3.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ComplianceService {

    private static final Set<String> FIELDS = Set.of("title", "description", "keywords", "hashtags");
    private static final Set<String> LIST_FIELDS = Set.of("keywords", "hashtags");
    private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() { };

    private final ContentRepository contentRepository;
    private final ComplianceRuleRepository complianceRuleRepository;
    private final ComplianceCheckRepository complianceCheckRepository;
    private final AiGateway aiGateway;
    private final JsonMapper jsonMapper;

    /**
     * Không đặt @Transactional ở đây: lượt gọi AI có thể kéo dài tới 10 giây, không nên giữ
     * kết nối CSDL trong lúc chờ. Mỗi lệnh repository tự chạy trong giao dịch riêng.
     * AI lỗi → AiServiceException (502/503) bay ra trước khi save nên không lưu gì (Contract A.3).
     */
    public ComplianceCheckResponse check(Long userId, Long contentId) {
        Content content = getOwnedContent(userId, contentId);

        List<AiComplianceRequest.Rule> rules =
                complianceRuleRepository.findByActiveTrue().stream().map(this::toAiRule).toList();
        // Mức của từng quy tắc lấy từ CHÍNH danh sách gửi đi: đúng "tại thời điểm kiểm tra",
        // kể cả khi Admin sửa quy tắc trong lúc đang chờ AI trả lời
        Map<String, RuleSeverity> severityByCode = rules.stream()
                .collect(Collectors.toMap(AiComplianceRequest.Rule::ruleCode, AiComplianceRequest.Rule::severity));

        AiComplianceRequest request = new AiComplianceRequest(
                content.getId(),
                content.getTitle(),
                content.getDescription(),
                ContentTextList.split(content.getKeywords()),
                ContentTextList.split(content.getHashtags()),
                rules);

        AiComplianceResponse response = aiGateway.call(userId, AiEndpoint.COMPLIANCE_CHECK, request,
                AiComplianceResponse.class, r -> validateResponse(content.getId(), severityByCode.keySet(), r));

        ComplianceCheck saved = complianceCheckRepository.save(ComplianceCheck.builder()
                .content(content)
                .status(response.status())
                .warningDetails(jsonMapper.writeValueAsString(withSeverity(response.warningDetails(), severityByCode)))
                .build());
        return ComplianceCheckResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ComplianceCheckResponse> history(Long userId, Long contentId) {
        getOwnedContent(userId, contentId);
        return complianceCheckRepository.findByContentIdOrderByCheckedAtDescIdDesc(contentId).stream()
                .map(ComplianceCheckResponse::from)
                .toList();
    }

    private Content getOwnedContent(Long userId, Long contentId) {
        // Không thuộc người dùng cũng trả 404 như không tồn tại, để không lộ id của người khác (IDOR)
        return contentRepository.findByIdAndProductUserId(contentId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy nội dung"));
    }

    private AiComplianceRequest.Rule toAiRule(ComplianceRule rule) {
        return new AiComplianceRequest.Rule(
                rule.getRuleCode(),
                rule.getRuleType(),
                jsonMapper.readValue(rule.getKeywords(), STRING_LIST),
                rule.getSeverity(),
                rule.getMessage(),
                rule.getFields() == null ? null : jsonMapper.readValue(rule.getFields(), STRING_LIST),
                rule.getExceptions() == null ? List.of() : jsonMapper.readValue(rule.getExceptions(), STRING_LIST));
    }

    /**
     * Gắn severity cho từng cảnh báo (Contract C.3, V2.4 dòng 14–15): RULE lấy mức của quy tắc đã gửi đi,
     * LLM cố định WARNING (LLM không quyết định mức). Giá trị AI Service tự gửi (nếu có) bị ghi đè.
     */
    static List<WarningDetail> withSeverity(List<WarningDetail> details, Map<String, RuleSeverity> severityByCode) {
        return details.stream()
                .map(d -> d.withSeverity("RULE".equals(d.source())
                        ? severityByCode.get(d.ruleCode())
                        : RuleSeverity.WARNING))
                .toList();
    }

    /**
     * Kiểm tra phản hồi đúng Contract C.3 trước khi lưu. Sai → 502, log AI_INVALID_RESPONSE, không lưu.
     * Không kiểm tra status khớp mức cao nhất vì warningDetails không có severity (LLM tự xếp mức).
     */
    static void validateResponse(Long contentId, Set<String> sentRuleCodes, AiComplianceResponse r) {
        if (!Objects.equals(r.contentId(), contentId)) {
            throw invalid("contentId không khớp: gửi " + contentId + ", nhận " + r.contentId());
        }
        if (r.status() == null || r.warningDetails() == null) {
            throw invalid("Thiếu status hoặc warningDetails");
        }
        if ((r.status() == ComplianceStatus.SAFE) != r.warningDetails().isEmpty()) {
            throw invalid("status " + r.status() + " không khớp số cảnh báo " + r.warningDetails().size());
        }
        for (WarningDetail d : r.warningDetails()) {
            validateDetail(d, sentRuleCodes);
        }
    }

    private static void validateDetail(WarningDetail d, Set<String> sentRuleCodes) {
        if (d == null || !FIELDS.contains(d.field())) {
            throw invalid("field không hợp lệ: " + (d == null ? null : d.field()));
        }
        if (d.message() == null || d.message().isBlank()) {
            throw invalid("Thiếu message");
        }
        boolean listField = LIST_FIELDS.contains(d.field());
        if (listField ? (d.itemIndex() == null || d.itemIndex() < 0) : d.itemIndex() != null) {
            throw invalid("itemIndex không hợp lệ với field " + d.field() + ": " + d.itemIndex());
        }
        if ((d.start() == null) != (d.end() == null)
                || (d.start() != null && (d.start() < 0 || d.end() < d.start()))) {
            throw invalid("start/end không hợp lệ: " + d.start() + ".." + d.end());
        }
        if ("RULE".equals(d.source())) {
            if (d.ruleCode() == null || d.ruleCode().isBlank()) {
                throw invalid("Cảnh báo RULE thiếu ruleCode");
            }
            // Không có trong danh sách gửi đi thì không biết mức độ, và AI đã trả sai hợp đồng
            if (!sentRuleCodes.contains(d.ruleCode())) {
                throw invalid("ruleCode không có trong các quy tắc đã gửi: " + d.ruleCode());
            }
        } else if ("LLM".equals(d.source())) {
            if (d.ruleCode() != null) {
                throw invalid("Cảnh báo LLM phải có ruleCode = null");
            }
            // V2.4 dòng 15: vị trí chỉ có khi AI Service tìm thấy nguyên văn câu trích, nên ba trường cùng có hoặc cùng null
            boolean anyPos = d.matched() != null || d.start() != null;
            boolean allPos = d.matched() != null && d.start() != null;
            if (anyPos && !allPos) {
                throw invalid("Cảnh báo LLM phải có đủ matched, start, end hoặc cả ba = null");
            }
        } else {
            throw invalid("source không hợp lệ: " + d.source());
        }
    }

    private static AiServiceException invalid(String reason) {
        log.warn("Phản hồi /compliance/check sai hợp đồng: {}", reason);
        return AiServiceException.invalidResponse(new IllegalStateException(reason));
    }
}
