package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.config.SecurityConfig;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.JwtService;
import com.dropshipassistant.backend.security.RestAccessDeniedHandler;
import com.dropshipassistant.backend.security.RestAuthenticationEntryPoint;
import com.dropshipassistant.backend.security.SecurityErrorWriter;
import com.dropshipassistant.backend.service.AdminSupplierService;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tầng web của nhà cung cấp (V2.6) với SecurityConfig THẬT: phân quyền (USER gọi #53–#58 → 403, ADMIN gọi #9 →
 * 403, không token → 401), 405 cho #8/#10/#11 đã bỏ, 400 của Bean Validation ở #55/#56 và dạng JSON
 * productCount/linkedProductCount.
 *
 * Dùng @WebMvcTest thay vì @SpringBootTest: không cần MySQL (BackendApplicationTests.contextLoads cần CSDL thật
 * nên lỗi khi chạy máy không có MySQL). Token giả bằng jwt() của spring-security-test (bỏ qua chữ ký và
 * DatabaseJwtAuthenticationConverter), nên test này kiểm tra luật phân quyền theo đường dẫn, không kiểm tra
 * bước đọc vai trò từ CSDL (đã có từ V2.1).
 */
@WebMvcTest(controllers = {SupplierController.class, AdminSupplierController.class})
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class, RestAccessDeniedHandler.class,
        SecurityErrorWriter.class})
class SupplierApiWebTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private SupplierService supplierService;
    @MockitoBean
    private AdminSupplierService adminSupplierService;
    @MockitoBean
    private JwtDecoder jwtDecoder;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private UserRepository userRepository;

    private static RequestPostProcessor asUser() {
        return jwt().jwt(j -> j.subject("7")).authorities(new SimpleGrantedAuthority("ROLE_USER"));
    }

    private static RequestPostProcessor asAdmin() {
        return jwt().jwt(j -> j.subject("1")).authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder b, String body) {
        return b.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private static final String VALID_BODY = """
            {"name":"Xưởng Á Châu","taxCode":"0101234567","phone":"0901234567"}
            """;

    // ---------- Phân quyền ----------

    @Test
    void user_callsAdminSupplierApis_403() throws Exception {
        mvc.perform(get("/api/admin/suppliers").with(asUser()))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.error").value("FORBIDDEN"));
        mvc.perform(get("/api/admin/suppliers/1").with(asUser())).andExpect(status().isForbidden());
        mvc.perform(json(post("/api/admin/suppliers"), VALID_BODY).with(asUser())).andExpect(status().isForbidden());
        mvc.perform(json(put("/api/admin/suppliers/1"), VALID_BODY).with(asUser())).andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/suppliers/1/deactivate").with(asUser())).andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/suppliers/1/activate").with(asUser())).andExpect(status().isForbidden());
        verify(adminSupplierService, never()).create(any());
    }

    @Test
    void admin_callsUserSupplierApis_403() throws Exception {
        mvc.perform(get("/api/suppliers").with(asAdmin())).andExpect(status().isForbidden());
        mvc.perform(get("/api/suppliers/1").with(asAdmin())).andExpect(status().isForbidden());
    }

    @Test
    void noToken_401() throws Exception {
        mvc.perform(get("/api/suppliers")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
        mvc.perform(get("/api/admin/suppliers")).andExpect(status().isUnauthorized());
    }

    // ---------- #8, #10, #11 đã bỏ ----------

    @Test
    void user_postPutDeleteSuppliers_405() throws Exception {
        mvc.perform(json(post("/api/suppliers"), VALID_BODY).with(asUser()))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.error").value("METHOD_NOT_ALLOWED"));
        mvc.perform(json(put("/api/suppliers/5"), VALID_BODY).with(asUser()))
                .andExpect(status().isMethodNotAllowed());
        mvc.perform(delete("/api/suppliers/5").with(asUser()))
                .andExpect(status().isMethodNotAllowed());
    }

    // ---------- Dạng JSON ----------

    @Test
    void user_list_hasProductCount_noLinkedProductCount_categoriesIsArray() throws Exception {
        Supplier s = Supplier.builder().id(5L).name("Xưởng Á Châu").productCategories("[\"Nhẫn\",\"Bông tai\"]")
                .active(true).build();
        when(supplierService.findActiveSummary(7L)).thenReturn(List.of(SupplierSummaryResponse.forUser(s, 2)));

        mvc.perform(get("/api/suppliers").with(asUser()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].productCount").value(2))
                .andExpect(jsonPath("$[0].linkedProductCount").doesNotExist())
                .andExpect(jsonPath("$[0].productCategories[1]").value("Bông tai"))
                .andExpect(jsonPath("$[0].shortName").isEmpty());
    }

    @Test
    void admin_list_hasLinkedProductCount_noProductCount_passesFilters() throws Exception {
        Supplier s = Supplier.builder().id(5L).name("Xưởng Á Châu").active(false).build();
        when(adminSupplierService.findAll(false, "0101")).thenReturn(List.of(SupplierSummaryResponse.forAdmin(s, 9)));

        mvc.perform(get("/api/admin/suppliers").param("active", "false").param("q", "0101").with(asAdmin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].linkedProductCount").value(9))
                .andExpect(jsonPath("$[0].productCount").doesNotExist())
                .andExpect(jsonPath("$[0].productCategories").isArray())
                .andExpect(jsonPath("$[0].active").value(false));
    }

    @Test
    void admin_list_badActiveParam_400() throws Exception {
        mvc.perform(get("/api/admin/suppliers").param("active", "abc").with(asAdmin()))
                .andExpect(status().isBadRequest());
    }

    // ---------- #55/#56: 400 Bean Validation ----------

    private void expect400(MockHttpServletRequestBuilder req, String body, String field) throws Exception {
        mvc.perform(json(req, body).with(asAdmin()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value(field));
    }

    @Test
    void create_invalidTaxCode_400() throws Exception {
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"taxCode\":\"01012345\"}", "taxCode");
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"taxCode\":\"0101234567-01\"}", "taxCode");
    }

    @Test
    void create_invalidEmails_400() throws Exception {
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"email\":\"khong-phai-email\"}", "email");
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"invoiceEmail\":\"a@\"}", "invoiceEmail");
    }

    @Test
    void create_invalidUrls_400() throws Exception {
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"businessLicenseUrl\":\"ftp://x/gpkd.pdf\"}",
                "businessLicenseUrl");
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"link\":\"achau.vn\"}", "link");
    }

    @Test
    void create_negativeNumbers_400() throws Exception {
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"creditLimit\":-1}", "creditLimit");
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"leadTimeDays\":-3}", "leadTimeDays");
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"moq\":-10}", "moq");
    }

    @Test
    void create_bankAccountNotDigits_tooManyCategories_noContact_400() throws Exception {
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"bankAccountNumber\":\"0123-456\"}", "bankAccountNumber");
        String categories = "[" + "\"x\",".repeat(20) + "\"y\"]";
        expect400(post("/api/admin/suppliers"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"productCategories\":" + categories + "}",
                "productCategories");
        expect400(post("/api/admin/suppliers"), "{\"name\":\"A\"}", "contactProvided");
        verify(adminSupplierService, never()).create(any());
    }

    @Test
    void create_unknownPaymentMethod_400() throws Exception {
        mvc.perform(json(post("/api/admin/suppliers"),
                        "{\"name\":\"A\",\"phone\":\"0901234567\",\"paymentMethods\":[\"BITCOIN\"]}").with(asAdmin()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
    }

    @Test
    void update_invalidTaxCode_400_serviceNotCalled() throws Exception {
        expect400(put("/api/admin/suppliers/3"),
                "{\"name\":\"A\",\"phone\":\"0901234567\",\"taxCode\":\"ABC1234567\"}", "taxCode");
        verify(adminSupplierService, never()).update(anyLong(), any());
    }

    @Test
    void create_valid_201_blankOptionalFieldsAccepted() throws Exception {
        mvc.perform(json(post("/api/admin/suppliers"),
                        "{\"name\":\"A\",\"phone\":\"\",\"email\":\"\",\"link\":\"https://a.vn\",\"taxCode\":\"\","
                                + "\"businessLicenseUrl\":\"\",\"creditLimit\":0,\"leadTimeDays\":0,\"moq\":0}")
                        .with(asAdmin()))
                .andExpect(status().isCreated());
        verify(adminSupplierService).create(any());
    }
}
