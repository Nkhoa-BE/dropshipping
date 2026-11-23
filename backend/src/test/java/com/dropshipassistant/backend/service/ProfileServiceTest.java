package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.account.ProfileResponse;
import com.dropshipassistant.backend.dto.account.ProfileUpdateRequest;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** #59, #60 (Contract V2.9, A.1.7): đọc/ghi đúng 3 trường của chính tài khoản; email, role, status không đổi. */
class ProfileServiceTest {

    private UserRepository userRepository;
    private ProfileService service;
    private User user;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        service = new ProfileService(userRepository);
        user = User.builder().id(7L).email("khoa@example.com").passwordHash("hash").role(UserRole.USER)
                .status(UserStatus.ACTIVE).fullName("Cũ").phone("0900000000").shopName("Shop cũ")
                .createdAt(LocalDateTime.of(2026, 10, 7, 21, 30)).build();
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void get_mapsSixFields() {
        ProfileResponse p = service.get(7L);

        assertThat(p).isEqualTo(new ProfileResponse("khoa@example.com", "Cũ", "0900000000", "Shop cũ",
                UserRole.USER, LocalDateTime.of(2026, 10, 7, 21, 30)));
    }

    @Test
    void update_setsOnlyThreeFields_keepsEmailRoleStatus() {
        ProfileResponse p = service.update(7L, new ProfileUpdateRequest("Nguyễn Văn Khoa", "+84912345678", "Khoa Jewelry"));

        assertThat(p.fullName()).isEqualTo("Nguyễn Văn Khoa");
        assertThat(p.phone()).isEqualTo("+84912345678");
        assertThat(p.shopName()).isEqualTo("Khoa Jewelry");
        assertThat(user.getEmail()).isEqualTo("khoa@example.com");
        assertThat(user.getRole()).isEqualTo(UserRole.USER);
        assertThat(user.getStatus()).isEqualTo(UserStatus.ACTIVE);
        assertThat(user.getPasswordHash()).isEqualTo("hash");
        verify(userRepository).saveAndFlush(user);
    }

    /** PUT thay thế toàn bộ: body {} → cả 3 trường về null. */
    @Test
    void update_emptyRequest_clearsAllThree() {
        ProfileResponse p = service.update(7L, new ProfileUpdateRequest(null, null, null));

        assertThat(p.fullName()).isNull();
        assertThat(p.phone()).isNull();
        assertThat(p.shopName()).isNull();
        assertThat(user.getFullName()).isNull();
    }

    @Test
    void request_normalizesBlankToNullAndTrims() {
        ProfileUpdateRequest r = new ProfileUpdateRequest("  Khoa  ", "   ", "");

        assertThat(r.fullName()).isEqualTo("Khoa");
        assertThat(r.phone()).isNull();
        assertThat(r.shopName()).isNull();
    }

    @Test
    void unknownUser_404() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.update(99L, new ProfileUpdateRequest("A", null, null)))
                .isInstanceOf(BusinessException.class)
                .extracting(e -> ((BusinessException) e).getErrorCode()).isEqualTo(ErrorCode.NOT_FOUND);
        verify(userRepository, never()).saveAndFlush(any());
    }
}
