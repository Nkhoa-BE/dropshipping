package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.dto.compliance.ComplianceRuleRequest;
import com.dropshipassistant.backend.entity.ComplianceRule;
import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;
import com.dropshipassistant.backend.repository.ComplianceRuleRepository;
import com.dropshipassistant.backend.service.ComplianceRuleValidator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.ArgumentCaptor;
import org.springframework.core.io.DefaultResourceLoader;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

/** Nạp lần đầu, bỏ qua và đồng bộ theo ruleCode khi bật app.compliance.sync-on-startup (V2.10, phương án 2A). */
class ComplianceRuleSeederTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final LocalDateTime CREATED = LocalDateTime.of(2026, 10, 28, 0, 2, 25);

    @TempDir
    Path tempDir;

    private final ComplianceRuleRepository repo = mock(ComplianceRuleRepository.class);
    private final PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
    private final TransactionStatus txStatus = mock(TransactionStatus.class);

    private ComplianceRuleSeeder seeder(String seedFile, boolean sync) {
        when(txManager.getTransaction(any())).thenReturn(txStatus);
        ComplianceRuleSeeder s = new ComplianceRuleSeeder(repo, new ComplianceRuleValidator(JSON), JSON,
                new DefaultResourceLoader(), txManager);
        ReflectionTestUtils.setField(s, "seedFile", seedFile);
        ReflectionTestUtils.setField(s, "syncOnStartup", sync);
        return s;
    }

    private String seedFile(ComplianceRuleRequest... rules) throws IOException {
        Path file = tempDir.resolve("rules-" + System.nanoTime() + ".json");
        Files.writeString(file, JSON.writeValueAsString(List.of(rules)));
        return file.toUri().toString();
    }

    /** Quy tắc thuốc lá như file seed mới (commit 23cbbce), có ngoại lệ. */
    private static ComplianceRuleRequest tobacco(List<String> exceptions) {
        return new ComplianceRuleRequest("BANNED-TOBACCO-KEYWORD", "BANNED-TOBACCO (keyword, error)", RuleType.KEYWORD,
                List.of("thuốc lá", "xì gà"), List.of("title", "description"), exceptions, RuleSeverity.ERROR,
                "Sản phẩm thuốc lá bị cấm đăng bán.", "Luật Đầu tư số 143/2025/QH15, Điều 6 khoản 1");
    }

    private static ComplianceRuleRequest contact() {
        return new ComplianceRuleRequest("CONTACT-INFO-KEYWORD", "CONTACT-INFO (keyword, error)", RuleType.KEYWORD,
                List.of("hotline", "zalo"), List.of("description"), List.of(), RuleSeverity.ERROR,
                "Không được dẫn khách ra ngoài sàn.", "Shopee: Quy định về đăng bán sản phẩm, mục C.4.d");
    }

    /**
     * Quy tắc như đang nằm trong CSDL: cột JSON ở dạng MySQL trả về (có dấu cách sau dấu phẩy), không có ngoại lệ
     * thì exceptions = null.
     */
    private static ComplianceRule dbRow(long id, String code, String name, String keywordsJson, String fieldsJson,
                                        String exceptionsJson, String message, String legal, boolean active) {
        return ComplianceRule.builder().id(id).ruleCode(code).name(name).ruleType(RuleType.KEYWORD)
                .keywords(keywordsJson).fields(fieldsJson).exceptions(exceptionsJson).severity(RuleSeverity.ERROR)
                .message(message).legalReference(legal).active(active).createdAt(CREATED).updatedAt(CREATED).build();
    }

    private static ComplianceRule dbTobacco(boolean active) {
        return dbRow(9, "BANNED-TOBACCO-KEYWORD", "BANNED-TOBACCO (keyword, error)", "[\"thuốc lá\", \"xì gà\"]",
                "[\"title\", \"description\"]", null, "Sản phẩm thuốc lá bị cấm đăng bán.",
                "Luật Đầu tư số 143/2025/QH15, Điều 6 khoản 1", active);
    }

    private static ComplianceRule dbContact() {
        return dbRow(3, "CONTACT-INFO-KEYWORD", "CONTACT-INFO (keyword, error)", "[\"hotline\", \"zalo\"]",
                "[\"description\"]", null, "Không được dẫn khách ra ngoài sàn.",
                "Shopee: Quy định về đăng bán sản phẩm, mục C.4.d", true);
    }

    /** Quy tắc quản trị viên tự tạo qua #41, không có trong file seed. */
    private static ComplianceRule dbCustom() {
        return dbRow(14, "PM_MWTJJK4M", "Quy tắc test", "[\"abc\"]", null, null, "Test", null, false);
    }

    @SuppressWarnings("unchecked")
    private List<ComplianceRule> savedOnce() {
        ArgumentCaptor<List<ComplianceRule>> saved = ArgumentCaptor.forClass(List.class);
        verify(repo).saveAll(saved.capture());
        return saved.getValue();
    }

    @Test
    void emptyTable_loadsWholeBundledFile() {
        seeder("classpath:seed/compliance_rules_seed.json", false).run(null);

        List<ComplianceRule> saved = savedOnce();
        assertThat(saved).hasSize(16).allSatisfy(r -> assertThat(r.getActive()).isTrue());
        assertThat(saved).extracting(ComplianceRule::getRuleCode).doesNotHaveDuplicates();
        verify(txManager).commit(txStatus);
    }

    @Test
    void tableNotEmpty_syncOff_skips() throws IOException {
        when(repo.count()).thenReturn(12L);

        seeder(seedFile(tobacco(List.of("gạt tàn thuốc lá"))), false).run(null);

        verify(repo).count();
        verifyNoMoreInteractions(repo);
        verifyNoInteractions(txManager);
    }

    @Test
    void sync_updatesSeedRule_newExceptions_keepsIdCreatedAtAndActive() throws IOException {
        ComplianceRule existing = dbTobacco(false);
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(existing));

        seeder(seedFile(tobacco(List.of("gạt tàn thuốc lá", "hộp đựng xì gà"))), true).run(null);

        assertThat(savedOnce()).containsExactly(existing);
        assertThat(existing.getExceptions()).isEqualTo("[\"gạt tàn thuốc lá\",\"hộp đựng xì gà\"]");
        assertThat(existing.getId()).isEqualTo(9L);
        assertThat(existing.getCreatedAt()).isEqualTo(CREATED);
        assertThat(existing.getActive()).as("đồng bộ không đổi active quản trị viên đã đặt").isFalse();
        verify(txManager).commit(txStatus);
    }

    /** Phương án 2A: quy tắc seed mà quản trị viên đã sửa (#42) vẫn bị seed ghi đè nội dung. */
    @Test
    void sync_seedRuleEditedByAdmin_isOverwritten() throws IOException {
        ComplianceRule edited = dbRow(3, "CONTACT-INFO-KEYWORD", "Tên quản trị viên đặt", "[\"hotline\"]",
                "[\"title\", \"description\"]", "[\"hotline cskh\"]", "Thông báo đã sửa", null, true);
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(edited));

        seeder(seedFile(contact()), true).run(null);

        assertThat(savedOnce()).containsExactly(edited);
        assertThat(edited.getName()).isEqualTo("CONTACT-INFO (keyword, error)");
        assertThat(edited.getKeywords()).isEqualTo("[\"hotline\",\"zalo\"]");
        assertThat(edited.getFields()).isEqualTo("[\"description\"]");
        assertThat(edited.getExceptions()).isNull();
        assertThat(edited.getMessage()).isEqualTo("Không được dẫn khách ra ngoài sàn.");
        assertThat(edited.getLegalReference()).isEqualTo("Shopee: Quy định về đăng bán sản phẩm, mục C.4.d");
    }

    @Test
    void sync_addsNewSeedRule_active_andKeepsCustomRule() throws IOException {
        ComplianceRule custom = dbCustom();
        when(repo.count()).thenReturn(2L);
        when(repo.findAll()).thenReturn(List.of(dbContact(), custom));

        seeder(seedFile(contact(), tobacco(List.of("gạt tàn thuốc lá"))), true).run(null);

        List<ComplianceRule> saved = savedOnce();
        assertThat(saved).hasSize(1);
        assertThat(saved.get(0).getRuleCode()).isEqualTo("BANNED-TOBACCO-KEYWORD");
        assertThat(saved.get(0).getId()).isNull();
        assertThat(saved.get(0).getActive()).isTrue();
        assertThat(custom.getName()).isEqualTo("Quy tắc test");
        assertThat(custom.getActive()).isFalse();
        verify(repo, never()).delete(any());
        verify(repo, never()).deleteAll(any());
    }

    /** Cột JSON MySQL có dấu cách, file seed không có, exceptions [] trong file và null trong bảng: vẫn là "không đổi". */
    @Test
    void sync_sameContentDifferentJsonSpacing_changesNothing() throws IOException {
        when(repo.count()).thenReturn(2L);
        when(repo.findAll()).thenReturn(List.of(dbContact(), dbCustom()));

        seeder(seedFile(contact()), true).run(null);

        verify(repo).count();
        verify(repo).findAll();
        verifyNoMoreInteractions(repo);
    }

    @Test
    void sync_runTwiceWithSameFile_secondRunChangesNothing() throws IOException {
        ComplianceRule existing = dbTobacco(true);
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(existing));
        String file = seedFile(tobacco(List.of("gạt tàn thuốc lá")));

        seeder(file, true).run(null);
        // Như MySQL đọc lại sau khi lưu: thêm dấu cách sau dấu phẩy
        existing.setKeywords("[\"thuốc lá\", \"xì gà\"]");
        seeder(file, true).run(null);

        verify(repo, times(2)).findAll();
        verify(repo, times(1)).saveAll(any());
    }

    @Test
    void sync_invalidRuleInFile_stopsStartup_changesNothing() throws IOException {
        ComplianceRule existing = dbTobacco(true);
        when(repo.count()).thenReturn(1L);
        ComplianceRuleRequest bad = new ComplianceRuleRequest("BAD-RULE", "Sai", RuleType.KEYWORD, List.of(),
                null, null, RuleSeverity.ERROR, "x", null);
        String file = seedFile(tobacco(List.of("gạt tàn thuốc lá")), bad);

        assertThatThrownBy(() -> seeder(file, true).run(null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Quy tắc thứ 2 (BAD-RULE)")
                .hasMessageContaining("keywords phải có ít nhất 1 phần tử");
        verify(repo).count();
        verifyNoMoreInteractions(repo);
        verifyNoInteractions(txManager);
        assertThat(existing.getExceptions()).isNull();
    }

    @Test
    void sync_duplicateRuleCodeInFile_stopsStartup_changesNothing() throws IOException {
        when(repo.count()).thenReturn(1L);
        String file = seedFile(contact(), contact());

        assertThatThrownBy(() -> seeder(file, true).run(null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("bị trùng ruleCode");
        verify(repo).count();
        verifyNoMoreInteractions(repo);
    }

    /** Lỗi CSDL giữa chừng: hoàn tác cả transaction, không commit; lỗi ném ra để dừng khởi động như khi nạp lần đầu. */
    @Test
    void sync_dbErrorWhileSaving_rollsBack() throws IOException {
        when(repo.count()).thenReturn(1L);
        when(repo.findAll()).thenReturn(List.of(dbTobacco(true)));
        when(repo.saveAll(any())).thenThrow(new IllegalStateException("mất kết nối"));
        String file = seedFile(tobacco(List.of("gạt tàn thuốc lá")), contact());

        assertThatThrownBy(() -> seeder(file, true).run(null)).hasMessageContaining("mất kết nối");
        verify(txManager).rollback(txStatus);
        verify(txManager, never()).commit(any());
    }
}
