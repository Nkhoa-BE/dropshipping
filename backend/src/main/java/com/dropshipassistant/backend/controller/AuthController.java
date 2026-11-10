package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.auth.FeaturesResponse;
import com.dropshipassistant.backend.dto.auth.ForgotPasswordRequest;
import com.dropshipassistant.backend.dto.auth.GoogleLoginRequest;
import com.dropshipassistant.backend.dto.auth.LoginRequest;
import com.dropshipassistant.backend.dto.auth.LoginResponse;
import com.dropshipassistant.backend.dto.auth.MessageResponse;
import com.dropshipassistant.backend.dto.auth.RegisterRequest;
import com.dropshipassistant.backend.dto.auth.RegisterResponse;
import com.dropshipassistant.backend.dto.auth.ResetPasswordRequest;
import com.dropshipassistant.backend.service.AuthService;
import com.dropshipassistant.backend.service.GoogleAuthService;
import com.dropshipassistant.backend.service.PasswordResetService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** #1, #2 và (V2.4 dòng 18–21) #44 cờ chức năng, #45 quên mật khẩu, #46 đặt lại mật khẩu, #47 đăng nhập Google. */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final PasswordResetService passwordResetService;
    private final GoogleAuthService googleAuthService;

    @PostMapping("/register")
    public ResponseEntity<RegisterResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    /** #44: công khai (chưa đăng nhập cũng gọi được) để trang đăng nhập biết hiện nút nào. */
    @GetMapping("/features")
    public FeaturesResponse features() {
        return new FeaturesResponse(passwordResetService.isEnabled(), googleAuthService.isEnabled(),
                googleAuthService.clientId());
    }

    /** #45: luôn 200 cùng một thông báo, dù email có tồn tại hay không. */
    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        passwordResetService.requestReset(request.email());
        return new MessageResponse(PasswordResetService.SENT_MESSAGE);
    }

    @PostMapping("/reset-password")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        passwordResetService.resetPassword(request.token(), request.newPassword());
        return new MessageResponse("Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.");
    }

    @PostMapping("/google")
    public LoginResponse google(@Valid @RequestBody GoogleLoginRequest request) {
        return googleAuthService.login(request.idToken());
    }
}
