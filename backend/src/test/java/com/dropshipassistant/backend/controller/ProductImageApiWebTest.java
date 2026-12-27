package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.config.SecurityConfig;
import com.dropshipassistant.backend.entity.ProductImage;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.JwtService;
import com.dropshipassistant.backend.security.RestAccessDeniedHandler;
import com.dropshipassistant.backend.security.RestAuthenticationEntryPoint;
import com.dropshipassistant.backend.security.SecurityErrorWriter;
import com.dropshipassistant.backend.service.ProductImageService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** #65 (Contract V2.16) với SecurityConfig thật: chỉ GET được mở, không cần token. */
@WebMvcTest(controllers = ProductImageController.class)
@Import({SecurityConfig.class, RestAuthenticationEntryPoint.class, RestAccessDeniedHandler.class,
        SecurityErrorWriter.class})
class ProductImageApiWebTest {

    @Autowired private MockMvc mvc;
    @MockitoBean private ProductImageService productImageService;
    @MockitoBean private JwtDecoder jwtDecoder;
    @MockitoBean private JwtService jwtService;
    @MockitoBean private UserRepository userRepository;

    @Test
    void noToken_200_imageBytes_longCache_nosniff() throws Exception {
        byte[] data = {1, 2, 3};
        when(productImageService.get("abc")).thenReturn(
                ProductImage.builder().id("abc").contentType("image/webp").data(data).build());

        mvc.perform(get("/api/product-images/abc"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/webp"))
                .andExpect(content().bytes(data))
                .andExpect(header().string("Cache-Control", containsString("max-age=31536000")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    @Test
    void unknownImage_404() throws Exception {
        when(productImageService.get("x")).thenThrow(BusinessException.notFound("Không tìm thấy ảnh"));
        mvc.perform(get("/api/product-images/x")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("NOT_FOUND"));
    }

    @Test
    void otherMethodsStillNeedToken_401() throws Exception {
        mvc.perform(put("/api/product-images/abc")).andExpect(status().isUnauthorized());
    }
}
