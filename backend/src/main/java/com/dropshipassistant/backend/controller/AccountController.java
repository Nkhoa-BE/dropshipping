package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.account.DeleteAccountRequest;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.AccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** #48 xóa tài khoản của chính mình (V2.4 dòng 20). Chỉ USER (SecurityConfig: /api/** hasRole USER). */
@RestController
@RequestMapping("/api/account")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;

    @DeleteMapping
    public ResponseEntity<Void> delete(@Valid @RequestBody DeleteAccountRequest request) {
        accountService.delete(CurrentUser.id(), request.password());
        return ResponseEntity.noContent().build();
    }
}
