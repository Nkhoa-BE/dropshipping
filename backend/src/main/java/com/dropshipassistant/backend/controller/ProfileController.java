package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.account.ProfileResponse;
import com.dropshipassistant.backend.dto.account.ProfileUpdateRequest;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.ProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * API #59, #60 (Contract V2.9, A.1.7). AUTH "User, Admin": SecurityConfig mở riêng đường dẫn này cho cả hai vai
 * trò, trước luật /api/** chỉ cho USER. Chỉ map đúng /api/account/profile, nên DELETE /api/account (#48 đã bỏ)
 * vẫn không có handler → 404.
 */
@RestController
@RequestMapping("/api/account/profile")
@RequiredArgsConstructor
public class ProfileController {

    private final ProfileService profileService;

    /** #59. */
    @GetMapping
    public ProfileResponse get() {
        return profileService.get(CurrentUser.id());
    }

    /** #60: sai độ dài/định dạng → 400 VALIDATION_ERROR; trường lạ (email, role, status…) bị bỏ qua. */
    @PutMapping
    public ProfileResponse update(@Valid @RequestBody ProfileUpdateRequest request) {
        return profileService.update(CurrentUser.id(), request);
    }
}
