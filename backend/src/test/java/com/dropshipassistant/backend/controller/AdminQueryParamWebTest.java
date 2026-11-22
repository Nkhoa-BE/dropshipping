package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.config.SecurityConfig;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.JwtService;
import com.dropshipassistant.backend.security.RestAccessDeniedHandler;
import com.dropshipassistant.backend.security.RestAuthenticationEntryPoint;
import com.dropshipassistant.backend.security.SecurityErrorWriter;
import com.dropshipassistant.backend.service.AdminComplianceRuleService;
import com.dropshipassistant.backend.service.AdminSupplierService;
import com.dropshipassistant.backend.service.AdminUserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tham số lọc của #37 (status), #40 (active), #53 (active) theo đúng Contract V2.8 A.5, A.9: chỉ ACTIVE/LOCKED và
 * true/false (đúng chữ hoa/thường), giá trị khác → 400 VALIDATION_ERROR theo khuôn lỗi A.2 và không gọi service;
 * không truyền hoặc chuỗi rỗng → không lọc (null). Kết quả Postman lượt 1: TC-ADM-04, TC-ADM-28, TC-ADM-55.
 *
 * Cùng cách dựng với SupplierApiWebTest: @WebMvcTest + SecurityConfig thật, token giả bằng jwt().
 */
@WebMvcTest(controllers = {AdminUserController.class, AdminComplianceRuleController.class,
        AdminSupplierController.class})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class, RestAccessDeniedHandler.class,
        SecurityErrorWriter.class})
class AdminQueryParamWebTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private AdminUserService adminUserService;
    @MockitoBean
    private AdminComplianceRuleService adminComplianceRuleService;
    @MockitoBean
    private AdminSupplierService adminSupplierService;
    @MockitoBean
    private JwtDecoder jwtDecoder;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserRepository userRepository;

    private static RequestPostProcessor asAdmin() {
        return jwt().jwt(j -> j.subject("1")).authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
    }

    private static void expect400(ResultActions result, String path, String param) throws Exception {
        result.andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.message").value("Tham số '" + param + "' không hợp lệ"))
                .andExpect(jsonPath("$.path").value(path))
                .andExpect(jsonPath("$.timestamp").exists());
    }

    // ---------- #37 ?status ----------

    @ParameterizedTest
    @ValueSource(strings = {"DELETED", "active", "Locked", "abc"})
    void users_invalidStatus_400(String value) throws Exception {
        expect400(mvc.perform(get("/api/admin/users").param("status", value).with(asAdmin())),
                "/api/admin/users", "status");
        verify(adminUserService, never()).findAll(any());
    }

    @Test
    void users_validOrMissingStatus_passedToService() throws Exception {
        when(adminUserService.findAll(any())).thenReturn(List.of());
        mvc.perform(get("/api/admin/users").param("status", "ACTIVE").with(asAdmin())).andExpect(status().isOk());
        verify(adminUserService).findAll(UserStatus.ACTIVE);
        mvc.perform(get("/api/admin/users").param("status", "LOCKED").with(asAdmin())).andExpect(status().isOk());
        verify(adminUserService).findAll(UserStatus.LOCKED);
        mvc.perform(get("/api/admin/users").with(asAdmin())).andExpect(status().isOk());
        mvc.perform(get("/api/admin/users").param("status", "").with(asAdmin())).andExpect(status().isOk());
        verify(adminUserService, times(2)).findAll(isNull());
    }

    // ---------- #40 ?active ----------

    @ParameterizedTest
    @ValueSource(strings = {"yes", "no", "1", "0", "on", "TRUE", "False", "abc"})
    void rules_invalidActive_400(String value) throws Exception {
        expect400(mvc.perform(get("/api/admin/compliance-rules").param("active", value).with(asAdmin())),
                "/api/admin/compliance-rules", "active");
        verify(adminComplianceRuleService, never()).findAll(any());
    }

    @Test
    void rules_validOrMissingActive_passedToService() throws Exception {
        when(adminComplianceRuleService.findAll(any())).thenReturn(List.of());
        mvc.perform(get("/api/admin/compliance-rules").param("active", "true").with(asAdmin())).andExpect(status().isOk());
        verify(adminComplianceRuleService).findAll(Boolean.TRUE);
        mvc.perform(get("/api/admin/compliance-rules").param("active", "false").with(asAdmin())).andExpect(status().isOk());
        verify(adminComplianceRuleService).findAll(Boolean.FALSE);
        mvc.perform(get("/api/admin/compliance-rules").with(asAdmin())).andExpect(status().isOk());
        verify(adminComplianceRuleService).findAll(isNull());
    }

    // ---------- #53 ?active ----------

    @ParameterizedTest
    @ValueSource(strings = {"yes", "no", "1", "0", "off", "TRUE", "False", "abc"})
    void suppliers_invalidActive_400(String value) throws Exception {
        expect400(mvc.perform(get("/api/admin/suppliers").param("active", value).with(asAdmin())),
                "/api/admin/suppliers", "active");
        verify(adminSupplierService, never()).findAll(any(), any());
    }

    @Test
    void suppliers_validOrMissingActive_passedToService() throws Exception {
        when(adminSupplierService.findAll(any(), any())).thenReturn(List.of());
        mvc.perform(get("/api/admin/suppliers").param("active", "true").param("q", "Xưởng").with(asAdmin()))
                .andExpect(status().isOk());
        verify(adminSupplierService).findAll(Boolean.TRUE, "Xưởng");
        mvc.perform(get("/api/admin/suppliers").param("active", "false").with(asAdmin())).andExpect(status().isOk());
        verify(adminSupplierService).findAll(Boolean.FALSE, null);
        mvc.perform(get("/api/admin/suppliers").with(asAdmin())).andExpect(status().isOk());
        verify(adminSupplierService).findAll(isNull(), isNull());
    }

    /** Frontend gửi active='' cho bộ lọc "Tất cả": vẫn 200 và không lọc (null), như trước khi sửa. */
    @Test
    void suppliers_emptyActive_treatedAsMissing() throws Exception {
        when(adminSupplierService.findAll(any(), any())).thenReturn(List.of());
        mvc.perform(get("/api/admin/suppliers?active=&q=CJ").with(asAdmin())).andExpect(status().isOk());
        verify(adminSupplierService).findAll(isNull(), anyString());
    }
}
