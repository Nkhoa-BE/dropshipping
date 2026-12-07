package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.config.SecurityConfig;
import com.dropshipassistant.backend.dto.account.ProfileResponse;
import com.dropshipassistant.backend.dto.account.ProfileUpdateRequest;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.JwtService;
import com.dropshipassistant.backend.security.RestAccessDeniedHandler;
import com.dropshipassistant.backend.security.RestAuthenticationEntryPoint;
import com.dropshipassistant.backend.security.SecurityErrorWriter;
import com.dropshipassistant.backend.service.ProfileService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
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

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tầng web của #59, #60 (Contract V2.9, sửa V2.14, A.1.7) với SecurityConfig THẬT: chỉ USER gọi được, ADMIN → 403
 * như các API kinh doanh, không token → 401, kiểm tra fullName/phone/shopName → 400,
 * chuẩn hóa khoảng trắng, body {} → cả 3 null, trường lạ (email, role, status) bị bỏ qua.
 * Cùng cách dựng với SupplierApiWebTest: @WebMvcTest, token giả bằng jwt().
 */
@WebMvcTest(controllers = ProfileController.class)
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class, RestAccessDeniedHandler.class,
        SecurityErrorWriter.class})
class ProfileApiWebTest {

    private static final String PATH = "/api/account/profile";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private ProfileService profileService;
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

    private static MockHttpServletRequestBuilder putJson(String body) {
        return put(PATH).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private static ProfileResponse profile(String email, UserRole role) {
        return new ProfileResponse(email, null, null, null, role, LocalDateTime.of(2026, 10, 7, 21, 30));
    }

    private ProfileUpdateRequest capturedUpdate(long userId) {
        ArgumentCaptor<ProfileUpdateRequest> captor = ArgumentCaptor.forClass(ProfileUpdateRequest.class);
        verify(profileService).update(eq(userId), captor.capture());
        return captor.getValue();
    }

    // ---------- Phân quyền ----------

    @Test
    void user_get_200_allSixKeysEvenWhenNull() throws Exception {
        when(profileService.get(7L)).thenReturn(profile("khoa@example.com", UserRole.USER));

        mvc.perform(get(PATH).with(asUser()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("khoa@example.com"))
                .andExpect(jsonPath("$.role").value("USER"))
                .andExpect(jsonPath("$.createdAt").value("2026-10-07T21:30:00"))
                .andExpect(jsonPath("$.fullName").isEmpty())
                .andExpect(jsonPath("$.phone").isEmpty())
                .andExpect(jsonPath("$.shopName").isEmpty())
                .andExpect(jsonPath("$.id").doesNotExist())
                .andExpect(jsonPath("$.status").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void user_put_200() throws Exception {
        when(profileService.update(eq(7L), any())).thenReturn(profile("khoa@example.com", UserRole.USER));

        mvc.perform(putJson("{\"fullName\":\"Khoa\"}").with(asUser()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("USER"));
        assertThat(capturedUpdate(7L).fullName()).isEqualTo("Khoa");
    }

    /** V2.14: Admin gọi #59, #60 → 403, cùng mã và thông báo như Admin gọi API kinh doanh; không chạm tới service. */
    @Test
    void admin_getAndPut_403_sameErrorAsBusinessApi() throws Exception {
        for (MockHttpServletRequestBuilder request : List.of(
                get("/api/products"), get(PATH), putJson("{\"fullName\":\"Quản trị viên\"}"))) {
            mvc.perform(request.with(asAdmin()))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.status").value(403))
                    .andExpect(jsonPath("$.error").value("FORBIDDEN"))
                    .andExpect(jsonPath("$.message").value("Bạn không có quyền thực hiện chức năng này"));
        }
        verifyNoInteractions(profileService);
    }

    /** Phân quyền xét trước khi kiểm tra dữ liệu: Admin gửi body sai vẫn 403, không phải 400. */
    @Test
    void admin_putInvalidBody_403NotValidationError() throws Exception {
        mvc.perform(putJson("{\"phone\":\"abc\"}").with(asAdmin()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("FORBIDDEN"))
                .andExpect(jsonPath("$.path").value(PATH));
        verifyNoInteractions(profileService);
    }

    @Test
    void noToken_401() throws Exception {
        mvc.perform(get(PATH)).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
        mvc.perform(putJson("{\"fullName\":\"A\"}")).andExpect(status().isUnauthorized());
        verifyNoInteractions(profileService);
    }

    @Test
    void otherMethod_405() throws Exception {
        mvc.perform(delete(PATH).with(asUser()))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.error").value("METHOD_NOT_ALLOWED"));
    }

    // ---------- #60 cập nhật ----------

    @Test
    void put_valid_trimsAndPassesToService() throws Exception {
        when(profileService.update(eq(7L), any())).thenReturn(profile("khoa@example.com", UserRole.USER));

        mvc.perform(putJson("""
                        {"fullName":"  Nguyễn Văn Khoa  ","phone":"  +84912345678 ","shopName":"Khoa Jewelry"}
                        """).with(asUser()))
                .andExpect(status().isOk());

        ProfileUpdateRequest r = capturedUpdate(7L);
        assertThat(r.fullName()).isEqualTo("Nguyễn Văn Khoa");
        assertThat(r.phone()).isEqualTo("+84912345678");
        assertThat(r.shopName()).isEqualTo("Khoa Jewelry");
    }

    @Test
    void put_emptyBody_allThreeNull() throws Exception {
        when(profileService.update(eq(7L), any())).thenReturn(profile("khoa@example.com", UserRole.USER));

        mvc.perform(putJson("{}").with(asUser())).andExpect(status().isOk());

        ProfileUpdateRequest r = capturedUpdate(7L);
        assertThat(r.fullName()).isNull();
        assertThat(r.phone()).isNull();
        assertThat(r.shopName()).isNull();
    }

    @Test
    void put_blankStrings_treatedAsNull() throws Exception {
        when(profileService.update(eq(7L), any())).thenReturn(profile("khoa@example.com", UserRole.USER));

        mvc.perform(putJson("{\"fullName\":\"   \",\"phone\":\"\",\"shopName\":\" \"}").with(asUser()))
                .andExpect(status().isOk());

        ProfileUpdateRequest r = capturedUpdate(7L);
        assertThat(r.fullName()).isNull();
        assertThat(r.phone()).isNull();
        assertThat(r.shopName()).isNull();
    }

    /** Contract: email, role, status gửi kèm bị bỏ qua, không 400; request chỉ có 3 trường nên service không nhận được. */
    @Test
    void put_unknownFieldsIgnored_200() throws Exception {
        when(profileService.update(eq(7L), any())).thenReturn(profile("khoa@example.com", UserRole.USER));

        mvc.perform(putJson("""
                        {"fullName":"Khoa","email":"hacker@example.com","role":"ADMIN","status":"LOCKED","id":1,"abc":true}
                        """).with(asUser()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("khoa@example.com"))
                .andExpect(jsonPath("$.role").value("USER"));
        assertThat(capturedUpdate(7L).fullName()).isEqualTo("Khoa");
    }

    @ParameterizedTest
    @ValueSource(strings = {"0912 345 678", "0912-345-678", "0912.345.678", "(091)2345678", "09123abc78",
            "84+912345678", "++84912345678", "+", "1234567", "12345678901234567890"})
    void put_invalidPhone_400(String phone) throws Exception {
        mvc.perform(putJson("{\"phone\":\"" + phone + "\"}").with(asUser()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.path").value(PATH))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("phone"));
        verify(profileService, never()).update(anyLong(), any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"12345678", "0912345678", "+84912345678", "1234567890123456789", "+1234567890123456789"})
    void put_validPhone_200(String phone) throws Exception {
        when(profileService.update(eq(7L), any())).thenReturn(profile("khoa@example.com", UserRole.USER));
        mvc.perform(putJson("{\"phone\":\"" + phone + "\"}").with(asUser())).andExpect(status().isOk());
        assertThat(capturedUpdate(7L).phone()).isEqualTo(phone);
    }

    @Test
    void put_fullNameAndShopNameTooLong_400() throws Exception {
        String s101 = "a".repeat(101);
        mvc.perform(putJson("{\"fullName\":\"" + s101 + "\",\"shopName\":\"" + s101 + "\"}").with(asUser()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.length()").value(2))
                .andExpect(jsonPath("$.fieldErrors[?(@.field == 'fullName')]").exists())
                .andExpect(jsonPath("$.fieldErrors[?(@.field == 'shopName')]").exists());
        verify(profileService, never()).update(anyLong(), any());
    }

    /** Giới hạn 100 ký tự tính sau khi bỏ khoảng trắng hai đầu. */
    @Test
    void put_100CharsWithSurroundingSpaces_200() throws Exception {
        when(profileService.update(eq(7L), any())).thenReturn(profile("khoa@example.com", UserRole.USER));
        String s100 = "b".repeat(100);
        mvc.perform(putJson("{\"shopName\":\"   " + s100 + "   \"}").with(asUser())).andExpect(status().isOk());
        assertThat(capturedUpdate(7L).shopName()).isEqualTo(s100);
    }

    @Test
    void put_missingOrBrokenBody_400() throws Exception {
        mvc.perform(put(PATH).contentType(MediaType.APPLICATION_JSON).with(asUser()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không đúng định dạng JSON"))
                .andExpect(jsonPath("$.fieldErrors").doesNotExist());
        mvc.perform(putJson("{\"fullName\": }").with(asUser())).andExpect(status().isBadRequest());
        verify(profileService, never()).update(anyLong(), any());
    }
}
