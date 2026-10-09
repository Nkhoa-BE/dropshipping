package com.dropshipassistant.backend.security;

import com.dropshipassistant.backend.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final SecurityErrorWriter errorWriter;

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException ex) throws IOException {
        if (ex instanceof LockedException) {
            errorWriter.write(request, response, ErrorCode.ACCOUNT_LOCKED, "Tài khoản đã bị khóa");
            return;
        }
        errorWriter.write(request, response, ErrorCode.UNAUTHORIZED,
                "Phiên đăng nhập không hợp lệ hoặc đã hết hạn, vui lòng đăng nhập lại");
    }
}
