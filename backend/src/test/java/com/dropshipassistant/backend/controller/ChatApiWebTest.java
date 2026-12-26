package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.config.SecurityConfig;
import com.dropshipassistant.backend.dto.chat.ChatExchangeResponse;
import com.dropshipassistant.backend.dto.chat.ChatMessageRequest;
import com.dropshipassistant.backend.dto.chat.ChatMessageResponse;
import com.dropshipassistant.backend.entity.enums.ChatRole;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.JwtService;
import com.dropshipassistant.backend.security.RestAccessDeniedHandler;
import com.dropshipassistant.backend.security.RestAuthenticationEntryPoint;
import com.dropshipassistant.backend.security.SecurityErrorWriter;
import com.dropshipassistant.backend.service.ChatService;
import org.junit.jupiter.api.Test;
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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tầng web của chatbot #62–#64 (Contract V2.15, A.13) với SecurityConfig THẬT: chỉ USER, Admin → 403, không token → 401;
 * #62 kiểm message (bỏ khoảng trắng rồi 1..1000 ký tự) và productId → 400 TRƯỚC khi tới service, nên lượt 400
 * không bị giới hạn tần suất đếm. Cùng cách dựng với ProfileApiWebTest.
 */
@WebMvcTest(controllers = ChatController.class)
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class, RestAccessDeniedHandler.class,
        SecurityErrorWriter.class})
class ChatApiWebTest {

    private static final String PATH = "/api/chat/messages";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private ChatService chatService;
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

    private static MockHttpServletRequestBuilder postJson(String body) {
        return post(PATH).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private static ChatMessageResponse message(long id, ChatRole role, Boolean inScope) {
        return new ChatMessageResponse(id, role, "nội dung", null, inScope, List.of(), List.of(),
                LocalDateTime.of(2026, 12, 16, 9, 30));
    }

    private ChatMessageRequest captured() {
        ArgumentCaptor<ChatMessageRequest> captor = ArgumentCaptor.forClass(ChatMessageRequest.class);
        verify(chatService).send(eq(7L), captor.capture());
        return captor.getValue();
    }

    // ---------- Phân quyền ----------

    @Test
    void admin_allThreeEndpoints_403_serviceUntouched() throws Exception {
        for (MockHttpServletRequestBuilder request : List.of(
                postJson("{\"message\":\"Hỏi\"}"), get(PATH), delete(PATH))) {
            mvc.perform(request.with(asAdmin()))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.error").value("FORBIDDEN"));
        }
        verifyNoInteractions(chatService);
    }

    @Test
    void noToken_401() throws Exception {
        mvc.perform(postJson("{\"message\":\"Hỏi\"}")).andExpect(status().isUnauthorized());
        mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
        mvc.perform(delete(PATH)).andExpect(status().isUnauthorized());
        verifyNoInteractions(chatService);
    }

    // ---------- #62 ----------

    @Test
    void user_post_200_userMessageKeysPresentWithNullAndEmptyArrays() throws Exception {
        when(chatService.send(eq(7L), any())).thenReturn(new ChatExchangeResponse(
                message(101, ChatRole.USER, null), message(102, ChatRole.ASSISTANT, true)));

        mvc.perform(postJson("{\"message\":\"  Nên bán gì?  \",\"productId\":15}").with(asUser()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userMessage.role").value("USER"))
                .andExpect(jsonPath("$.userMessage.inScope").isEmpty())
                .andExpect(jsonPath("$.userMessage.productId").isEmpty())
                .andExpect(jsonPath("$.userMessage.sources").isArray())
                .andExpect(jsonPath("$.userMessage.suggestedProducts").isArray())
                .andExpect(jsonPath("$.userMessage.createdAt").value("2026-12-16T09:30:00"))
                .andExpect(jsonPath("$.assistantMessage.inScope").value(true));
        assertThat(captured()).isEqualTo(new ChatMessageRequest("Nên bán gì?", 15L));
    }

    @Test
    void message1000CharsAfterStrip_accepted() throws Exception {
        String message = "a".repeat(1000);
        mvc.perform(postJson("{\"message\":\"   " + message + "   \"}").with(asUser())).andExpect(status().isOk());
        assertThat(captured().message()).hasSize(1000);
    }

    @Test
    void invalidMessageOrProductId_400_serviceNotCalled_soNotCounted() throws Exception {
        for (String body : List.of(
                "{}",
                "{\"message\":null}",
                "{\"message\":\"\"}",
                "{\"message\":\"   \"}",
                "{\"message\":\"" + "a".repeat(1001) + "\"}",
                "{\"message\":\"Hỏi\",\"productId\":0}",
                "{\"message\":\"Hỏi\",\"productId\":-3}",
                "{\"message\":\"Hỏi\",\"productId\":\"abc\"}",
                "khong phai json")) {
            mvc.perform(postJson(body).with(asUser()))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
        }
        verifyNoInteractions(chatService);
    }

    /** Định dạng A.2 như các API khác: message chung, lý do cụ thể nằm trong fieldErrors. */
    @Test
    void emptyOrMissingMessage_A2_fieldErrorVuiLongNhapCauHoi() throws Exception {
        for (String body : List.of("{\"message\":\"   \"}", "{\"message\":\"\"}", "{}")) {
            mvc.perform(postJson(body).with(asUser()))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
                    .andExpect(jsonPath("$.fieldErrors.length()").value(1))
                    .andExpect(jsonPath("$.fieldErrors[0].field").value("message"))
                    .andExpect(jsonPath("$.fieldErrors[0].message").value("Vui lòng nhập câu hỏi"));
        }
    }

    @Test
    void message1001Chars_A2_fieldErrorToiDa1000() throws Exception {
        mvc.perform(postJson("{\"message\":\"" + "a".repeat(1001) + "\"}").with(asUser()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.message").value("Dữ liệu không hợp lệ"))
                .andExpect(jsonPath("$.fieldErrors.length()").value(1))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("message"))
                .andExpect(jsonPath("$.fieldErrors[0].message").value("Câu hỏi tối đa 1000 ký tự"));
    }

    // ---------- #63, #64 ----------

    @Test
    void user_get_200_arrayAndLimitPassedThrough() throws Exception {
        when(chatService.list(7L, "20")).thenReturn(List.of(message(101, ChatRole.USER, null)));

        mvc.perform(get(PATH).param("limit", "20").with(asUser()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(101))
                .andExpect(jsonPath("$[0].role").value("USER"));
    }

    @Test
    void user_delete_204() throws Exception {
        mvc.perform(delete(PATH).with(asUser())).andExpect(status().isNoContent());
        verify(chatService).clear(7L);
    }
}
