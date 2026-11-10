package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.admin.AdminUserResponse;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra #37–#39 theo Contract A.9: lọc status, khóa/mở khóa idempotent, không khóa được Admin, 404.
 */
class AdminUserServiceTest {

    private UserRepository userRepository;
    private AdminUserService service;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        service = new AdminUserService(userRepository);
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private User user(long id, UserRole role, UserStatus status) {
        User u = User.builder().id(id).email("u" + id + "@test.com").passwordHash("hash")
                .role(role).status(status).build();
        when(userRepository.findById(id)).thenReturn(Optional.of(u));
        return u;
    }

    @Test
    void findAll_noFilter_includesAdmins() {
        when(userRepository.findByStatusNotOrderByCreatedAtDescIdDesc(UserStatus.DELETED)).thenReturn(List.of(
                User.builder().id(2L).email("a@test.com").role(UserRole.ADMIN).status(UserStatus.ACTIVE).build(),
                User.builder().id(1L).email("b@test.com").role(UserRole.USER).status(UserStatus.LOCKED).build()));

        List<AdminUserResponse> result = service.findAll(null);

        assertThat(result).extracting(AdminUserResponse::role).containsExactly(UserRole.ADMIN, UserRole.USER);
        verify(userRepository, never()).findByStatusOrderByCreatedAtDescIdDesc(any());
    }

    @Test
    void findAll_withStatus_usesFilter() {
        when(userRepository.findByStatusOrderByCreatedAtDescIdDesc(UserStatus.LOCKED)).thenReturn(List.of());

        assertThat(service.findAll(UserStatus.LOCKED)).isEmpty();
        verify(userRepository, never()).findByStatusNotOrderByCreatedAtDescIdDesc(any());
    }

    @Test
    void lock_activeUser_becomesLocked() {
        User u = user(5L, UserRole.USER, UserStatus.ACTIVE);

        AdminUserResponse result = service.lock(5L);

        assertThat(result.status()).isEqualTo(UserStatus.LOCKED);
        assertThat(u.getStatus()).isEqualTo(UserStatus.LOCKED);
        verify(userRepository).saveAndFlush(u);
    }

    @Test
    void lock_alreadyLocked_returns200_withoutWriting() {
        user(5L, UserRole.USER, UserStatus.LOCKED);

        assertThat(service.lock(5L).status()).isEqualTo(UserStatus.LOCKED);
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void lock_admin_invalidState_andStatusUnchanged() {
        User admin = user(1L, UserRole.ADMIN, UserStatus.ACTIVE);

        assertThatThrownBy(() -> service.lock(1L))
                .hasMessage("Không thể khóa tài khoản Admin")
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATE);
        assertThat(admin.getStatus()).isEqualTo(UserStatus.ACTIVE);
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void unlock_lockedUser_becomesActive() {
        user(5L, UserRole.USER, UserStatus.LOCKED);

        assertThat(service.unlock(5L).status()).isEqualTo(UserStatus.ACTIVE);
    }

    @Test
    void unlock_alreadyActive_returns200_withoutWriting() {
        user(5L, UserRole.USER, UserStatus.ACTIVE);

        assertThat(service.unlock(5L).status()).isEqualTo(UserStatus.ACTIVE);
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void lockAndUnlock_unknownUser_404() {
        assertThatThrownBy(() -> service.lock(999L)).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        assertThatThrownBy(() -> service.unlock(999L)).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    /** V2.4 dòng 20: tài khoản đã xóa coi như không tồn tại. */
    @Test
    void lockOrUnlock_deletedUser_404() {
        user(9L, UserRole.USER, UserStatus.DELETED);

        assertThatThrownBy(() -> service.lock(9L)).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        assertThatThrownBy(() -> service.unlock(9L)).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
        verify(userRepository, never()).saveAndFlush(any());
    }
}
