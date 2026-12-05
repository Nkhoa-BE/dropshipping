package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.dto.compliance.ComplianceSuggestionResponse;
import com.dropshipassistant.backend.dto.compliance.SuggestionItem;
import com.dropshipassistant.backend.dto.compliance.SuggestionWarningDetail;
import com.dropshipassistant.backend.dto.compliance.WarningDetail;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceRequest;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceResponse;
import com.dropshipassistant.backend.dto.compliance.ai.AiComplianceSuggestResponse;
import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * API #61 Gợi ý sửa (Contract V2.13, A.10, C.4).
 * - Kiểm quyền, lấy nội dung ĐÃ LƯU và quy tắc đang bật, dựng request y như #25 (ComplianceService.prepare).
 * - Gọi POST /compliance/suggest qua AiGateway: ghi ai_usage_logs COMPLIANCE_SUGGEST cả khi thành công lẫn khi lỗi;
 *   AI trả 503/quá 60 giây/không kết nối → 503; AI trả 401, 422, lỗi khác → 502; sai hợp đồng → 502, log AI_INVALID_RESPONSE.
 * - KHÔNG lưu ComplianceCheck, không đổi trạng thái Content: gợi ý không phải một lượt kiểm tra.
 * Không đặt @Transactional: lượt gọi AI có thể kéo dài tới 60 giây, không giữ kết nối CSDL trong lúc chờ.
 */
@Service
@RequiredArgsConstructor
public class ComplianceSuggestionService {

    /** Độ dài tối đa của suggestion.text theo trường, đơn vị code point (Contract V2.13, C.4). */
    static final Map<String, Integer> MAX_TEXT = Map.of("title", 255, "description", 1000, "keywords", 100, "hashtags", 100);

    private final ComplianceService complianceService;
    private final AiGateway aiGateway;

    public ComplianceSuggestionResponse suggest(Long userId, Long contentId) {
        ComplianceService.Prepared prepared = complianceService.prepare(userId, contentId);
        AiComplianceRequest request = prepared.request();
        Map<String, RuleSeverity> severityByCode = prepared.severityByCode();

        AiComplianceSuggestResponse response = aiGateway.call(userId, AiEndpoint.COMPLIANCE_SUGGEST, request,
                AiComplianceSuggestResponse.class, r -> validateResponse(request, severityByCode, r));

        List<WarningDetail> withSeverity = ComplianceService.withSeverity(
                response.warningDetails().stream().map(AiComplianceSuggestResponse.Detail::toWarningDetail).toList(),
                severityByCode);
        List<SuggestionWarningDetail> details = new ArrayList<>(withSeverity.size());
        for (int i = 0; i < withSeverity.size(); i++) {
            details.add(SuggestionWarningDetail.of(withSeverity.get(i), toItem(response.warningDetails().get(i).suggestion())));
        }
        return new ComplianceSuggestionResponse(response.contentId(), response.status(), details);
    }

    /**
     * Kiểm phần giống C.3 bằng đúng bước kiểm của #25, rồi kiểm suggestion của từng cảnh báo theo bảng #61.
     * Sai bất kỳ cảnh báo nào → cả response sai hợp đồng (không trả câu sửa nào).
     */
    static void validateResponse(AiComplianceRequest request, Map<String, RuleSeverity> severityByCode,
                                 AiComplianceSuggestResponse r) {
        List<WarningDetail> asCheck = r.warningDetails() == null ? null
                : r.warningDetails().stream().map(d -> d == null ? null : d.toWarningDetail()).toList();
        ComplianceService.validateResponse(AiEndpoint.COMPLIANCE_SUGGEST, request.contentId(), severityByCode.keySet(),
                new AiComplianceResponse(r.contentId(), r.status(), asCheck));
        for (AiComplianceSuggestResponse.Detail d : r.warningDetails()) {
            validateSuggestion(request, d);
        }
    }

    private static void validateSuggestion(AiComplianceRequest request, AiComplianceSuggestResponse.Detail d) {
        JsonNode s = d.suggestion();
        if (s == null) {
            throw invalid("Thiếu khóa suggestion (" + where(d) + ")");
        }
        if (s.isNull()) {
            return;
        }
        if (!s.isObject()) {
            throw invalid("suggestion không phải object hay null (" + where(d) + ")");
        }
        JsonNode text = s.get("text");
        if (text == null || !text.isString()) {
            throw invalid("suggestion.text không phải chuỗi (" + where(d) + ")");
        }
        JsonNode start = s.get("start");
        JsonNode end = s.get("end");
        if (!isInt(start) || !isInt(end)) {
            throw invalid("suggestion.start/end không phải số nguyên (" + where(d) + ")");
        }
        int from = start.intValue();
        int to = end.intValue();
        if (from < 0 || from > to) {
            throw invalid("suggestion.start/end không hợp lệ: " + from + ".." + to + " (" + where(d) + ")");
        }
        String original = sentText(request, d);
        int length = original.codePointCount(0, original.length());
        if (to > length) {
            throw invalid("suggestion.end " + to + " vượt độ dài " + length + " (" + where(d) + ")");
        }
        String value = text.stringValue();
        if (value.isEmpty() && "title".equals(d.field())) {
            throw invalid("suggestion.text rỗng ở title");
        }
        int textLength = value.codePointCount(0, value.length());
        int max = MAX_TEXT.get(d.field());
        if (textLength > max) {
            throw invalid("suggestion.text dài " + textLength + " ký tự, tối đa " + max + " (" + where(d) + ")");
        }
    }

    private static boolean isInt(JsonNode n) {
        return n != null && n.isIntegralNumber() && n.canConvertToInt();
    }

    /**
     * Văn bản Backend đã gửi trong trường của cảnh báo (keywords/hashtags: phần tử itemIndex). itemIndex ngoài danh sách
     * đã gửi thì không có văn bản để đối chiếu vị trí → sai hợp đồng. null (trường tùy chọn) coi như chuỗi rỗng.
     */
    private static String sentText(AiComplianceRequest request, AiComplianceSuggestResponse.Detail d) {
        String text = switch (d.field()) {
            case "title" -> request.title();
            case "description" -> request.description();
            default -> {
                List<String> items = "keywords".equals(d.field()) ? request.keywords() : request.hashtags();
                if (items == null || d.itemIndex() >= items.size()) {
                    throw invalid("itemIndex " + d.itemIndex() + " ngoài danh sách " + d.field() + " đã gửi");
                }
                yield items.get(d.itemIndex());
            }
        };
        return text == null ? "" : text;
    }

    private static SuggestionItem toItem(JsonNode s) {
        return s.isNull() ? null : new SuggestionItem(s.get("text").stringValue(), s.get("start").intValue(), s.get("end").intValue());
    }

    private static String where(AiComplianceSuggestResponse.Detail d) {
        return d.field() + (d.itemIndex() == null ? "" : "[" + d.itemIndex() + "]") + ", " + d.ruleCode();
    }

    private static AiServiceException invalid(String reason) {
        return ComplianceService.invalid(AiEndpoint.COMPLIANCE_SUGGEST, reason);
    }
}
