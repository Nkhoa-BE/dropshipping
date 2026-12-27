package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.config.SecurityConfig;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.JwtService;
import com.dropshipassistant.backend.security.RestAccessDeniedHandler;
import com.dropshipassistant.backend.security.RestAuthenticationEntryPoint;
import com.dropshipassistant.backend.security.SecurityErrorWriter;
import com.dropshipassistant.backend.service.AdminComplianceRuleService;
import com.dropshipassistant.backend.service.AdminStatsService;
import com.dropshipassistant.backend.service.AdminSupplierService;
import com.dropshipassistant.backend.service.AdminUserService;
import com.dropshipassistant.backend.service.AuthService;
import com.dropshipassistant.backend.service.CatalogService;
import com.dropshipassistant.backend.service.ComplianceService;
import com.dropshipassistant.backend.service.ChatService;
import com.dropshipassistant.backend.service.ComplianceSuggestionService;
import com.dropshipassistant.backend.service.ContentService;
import com.dropshipassistant.backend.service.DashboardService;
import com.dropshipassistant.backend.service.FinanceService;
import com.dropshipassistant.backend.service.GoogleAuthService;
import com.dropshipassistant.backend.service.PasswordResetService;
import com.dropshipassistant.backend.service.ProductImageService;
import com.dropshipassistant.backend.service.ProductService;
import com.dropshipassistant.backend.service.ProductSummaryService;
import com.dropshipassistant.backend.service.ProductSupplierService;
import com.dropshipassistant.backend.service.ProfileService;
import com.dropshipassistant.backend.service.ResearchService;
import com.dropshipassistant.backend.service.SupplierService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * V2.8: #48 "người bán tự xóa tài khoản" đã bỏ theo góp ý hội đồng giữa kỳ (số thứ tự giữ nguyên, không dùng lại).
 * Gọi DELETE /api/account bằng token USER hợp lệ → 404 NOT_FOUND (đường dẫn không còn phương thức nào nên là 404,
 * khác #8/#10/#11 trả 405 vì /api/suppliers còn GET), và không đụng tới dữ liệu người dùng.
 *
 * Nạp TẤT CẢ controller (không giới hạn danh sách) để chắc chắn không còn handler nào nhận /api/account.
 */
@WebMvcTest
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class, RestAccessDeniedHandler.class,
        SecurityErrorWriter.class})
class RemovedAccountApiWebTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean private JwtDecoder jwtDecoder;
    @MockitoBean private JwtService jwtService;
    @MockitoBean private UserRepository userRepository;

    @MockitoBean private AuthService authService;
    @MockitoBean private PasswordResetService passwordResetService;
    @MockitoBean private GoogleAuthService googleAuthService;
    @MockitoBean private ProductService productService;
    @MockitoBean private ProductSummaryService productSummaryService;
    @MockitoBean private SupplierService supplierService;
    @MockitoBean private ProductSupplierService productSupplierService;
    @MockitoBean private ResearchService researchService;
    @MockitoBean private ContentService contentService;
    @MockitoBean private ComplianceService complianceService;
    @MockitoBean private ComplianceSuggestionService complianceSuggestionService;
    @MockitoBean private FinanceService financeService;
    @MockitoBean private DashboardService dashboardService;
    @MockitoBean private CatalogService catalogService;
    @MockitoBean private AdminUserService adminUserService;
    @MockitoBean private AdminStatsService adminStatsService;
    @MockitoBean private AdminComplianceRuleService adminComplianceRuleService;
    @MockitoBean private AdminSupplierService adminSupplierService;
    // V2.9: ProfileController (#59, #60) map /api/account/profile; DELETE /api/account vẫn phải 404
    @MockitoBean private ProfileService profileService;
    // V2.15: ChatController (#62–#64)
    @MockitoBean private ChatService chatService;
    @MockitoBean private ProductImageService productImageService;

    @Test
    void user_deleteAccount_removed_404_userDataUntouched() throws Exception {
        mvc.perform(delete("/api/account")
                        .with(jwt().jwt(j -> j.subject("7")).authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"password\":\"dung123\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("NOT_FOUND"));

        // Không đọc/ghi/xóa gì trên bảng users
        verifyNoInteractions(userRepository);
        verifyNoInteractions(profileService);
    }
}
