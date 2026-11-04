package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.compliance.ComplianceRuleRequest;
import com.dropshipassistant.backend.dto.compliance.ComplianceRuleResponse;
import com.dropshipassistant.backend.dto.compliance.ComplianceRuleUpdateRequest;
import com.dropshipassistant.backend.entity.ComplianceRule;
import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ComplianceRuleRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra #40–#42 theo Contract A.9 (dòng 11). Dùng ComplianceRuleValidator thật để kiểm tra đúng
 * bộ quy tắc mà seeder cũng dùng.
 */
class AdminComplianceRuleServiceTest {

    private static final Long RULE_ID = 3L;

    private ComplianceRuleRepository repository;
    private AdminComplianceRuleService service;

    @BeforeEach
    void setUp() {
        repository = mock(ComplianceRuleRepository.class);
        service = new AdminComplianceRuleService(repository, new ComplianceRuleValidator(JsonMapper.builder().build()));
        when(repository.saveAndFlush(any(ComplianceRule.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private static ComplianceRuleRequest createRequest(String code, RuleType type, List<String> keywords,
                                                       List<String> fields, List<String> exceptions) {
        return new ComplianceRuleRequest(code, " Thông tin liên hệ ", type, keywords, fields, exceptions,
                RuleSeverity.ERROR, "Không chứa số điện thoại", null);
    }

    private static ComplianceRuleUpdateRequest updateRequest(String code, List<String> fields, Boolean active) {
        return new ComplianceRuleUpdateRequest(code, "Tên mới", RuleType.KEYWORD, List.of("zalo"), fields,
                List.of(), RuleSeverity.WARNING, "Thông báo mới", "Điều 8", active);
    }

    private ComplianceRule existing() {
        ComplianceRule rule = ComplianceRule.builder().id(RULE_ID).ruleCode("CONTACT-INFO-KEYWORD").name("Cũ")
                .ruleType(RuleType.KEYWORD).keywords("[\"hotline\"]").exceptions("[\"x\"]")
                .severity(RuleSeverity.ERROR).message("Cũ").active(true).build();
        when(repository.findById(RULE_ID)).thenReturn(Optional.of(rule));
        return rule;
    }

    @Test
    void create_emptyExceptions_storedNull_respondedEmptyArray() {
        ComplianceRuleResponse result = service.create(
                createRequest(" CONTACT-PHONE ", RuleType.REGEX, List.of("0\\d{9}"), null, List.of()));

        assertThat(result.ruleCode()).isEqualTo("CONTACT-PHONE");
        assertThat(result.name()).isEqualTo("Thông tin liên hệ");
        assertThat(result.exceptions()).isEqualTo("[]");
        assertThat(result.fields()).isNull();
        assertThat(result.active()).isTrue();
        ArgumentCaptor<ComplianceRule> saved = ArgumentCaptor.forClass(ComplianceRule.class);
        verify(repository).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getExceptions()).isNull();   // [] → null khi lưu
    }

    @Test
    void create_duplicateRuleCode_409() {
        when(repository.existsByRuleCode("CONTACT-PHONE")).thenReturn(true);

        assertThatThrownBy(() -> service.create(
                createRequest("CONTACT-PHONE", RuleType.KEYWORD, List.of("zalo"), null, null)))
                .extracting("errorCode").isEqualTo(ErrorCode.CONFLICT);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void create_invalidRegex_400() {
        assertThatThrownBy(() -> service.create(
                createRequest("BAD-REGEX", RuleType.REGEX, List.of("(abc"), null, null)))
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void create_emptyFields_400() {
        assertThatThrownBy(() -> service.create(
                createRequest("RULE-1", RuleType.KEYWORD, List.of("zalo"), List.of(), null)))
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void create_lowercaseRuleCode_400() {
        assertThatThrownBy(() -> service.create(
                createRequest("rule-1", RuleType.KEYWORD, List.of("zalo"), null, null)))
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    @Test
    void update_replacesAllFields_andDeactivates() {
        ComplianceRule rule = existing();

        ComplianceRuleResponse result = service.update(RULE_ID, updateRequest(null, List.of("title"), false));

        assertThat(rule.getName()).isEqualTo("Tên mới");
        assertThat(rule.getSeverity()).isEqualTo(RuleSeverity.WARNING);
        assertThat(rule.getExceptions()).isNull();               // [] → null khi lưu
        assertThat(rule.getActive()).isFalse();
        assertThat(rule.getRuleCode()).isEqualTo("CONTACT-INFO-KEYWORD");
        assertThat(result.exceptions()).isEqualTo("[]");
        assertThat(result.fields()).isEqualTo("[\"title\"]");
    }

    @Test
    void update_sameRuleCode_allowed() {
        existing();

        assertThat(service.update(RULE_ID, updateRequest(" CONTACT-INFO-KEYWORD ", null, true)).active()).isTrue();
    }

    @Test
    void update_differentRuleCode_400_andEntityUnchanged() {
        ComplianceRule rule = existing();

        assertThatThrownBy(() -> service.update(RULE_ID, updateRequest("OTHER", null, true)))
                .hasMessage("ruleCode không được thay đổi")
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThat(rule.getName()).isEqualTo("Cũ");
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void update_missingActive_400() {
        ComplianceRule rule = existing();

        assertThatThrownBy(() -> service.update(RULE_ID, updateRequest(null, null, null)))
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThat(rule.getName()).isEqualTo("Cũ");
    }

    @Test
    void update_invalidData_entityUnchanged() {
        ComplianceRule rule = existing();
        ComplianceRuleUpdateRequest bad = new ComplianceRuleUpdateRequest(null, "Tên mới", RuleType.REGEX,
                List.of("(abc"), null, null, RuleSeverity.ERROR, "m", null, true);

        assertThatThrownBy(() -> service.update(RULE_ID, bad)).extracting("errorCode")
                .isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertThat(rule.getName()).isEqualTo("Cũ");               // kiểm tra hết rồi mới ghi
    }

    @Test
    void update_notFound_404() {
        assertThatThrownBy(() -> service.update(999L, updateRequest(null, null, true)))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    @Test
    void findAll_filtersByActive() {
        when(repository.findByActiveOrderByCreatedAtDescIdDesc(false)).thenReturn(List.of());

        assertThat(service.findAll(false)).isEmpty();
        verify(repository, never()).findAllByOrderByCreatedAtDescIdDesc();
    }
}
