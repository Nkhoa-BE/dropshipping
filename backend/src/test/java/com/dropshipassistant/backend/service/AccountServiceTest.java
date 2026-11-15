package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserRole;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.UserRepository;
import com.dropshipassistant.backend.security.LoginAttemptLimiter;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** #48 (V2.4 dòng 20): xóa dữ liệu kinh doanh, ẩn danh hóa tài khoản, sai mật khẩu 400, Admin 403. */
class AccountServiceTest {

    private UserRepository userRepository;
    private PasswordEncoder encoder;
    private LoginAttemptLimiter limiter;
    private EntityManager em;
    private AccountService service;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        encoder = mock(PasswordEncoder.class);
        limiter = mock(LoginAttemptLimiter.class);
        em = mock(EntityManager.class);
        Query query = mock(Query.class);
        when(em.createQuery(anyString())).thenReturn(query);
        when(query.setParameter(anyString(), any())).thenReturn(query);
        service = new AccountService(userRepository, encoder, limiter);
        service.setEntityManager(em);
    }

    private User user(UserRole role, UserStatus status) {
        User u = User.builder().id(7L).email("a@b.vn").passwordHash("hash").role(role).status(status).build();
        when(userRepository.findById(7L)).thenReturn(Optional.of(u));
        return u;
    }

    @Test
    void correctPassword_deletesAllBusinessData_andAnonymizes() {
        User u = user(UserRole.USER, UserStatus.ACTIVE);
        when(encoder.matches("dung123", "hash")).thenReturn(true);
        when(encoder.encode(anyString())).thenReturn("random-hash");

        service.delete(7L, "dung123");

        // V2.6: 8 câu xóa theo thứ tự con → cha; không còn câu xóa nhà cung cấp (dữ liệu dùng chung)
        org.mockito.ArgumentCaptor<String> jpql = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(em, times(8)).createQuery(jpql.capture());
        assertThat(jpql.getAllValues()).noneMatch(q -> q.contains("DELETE FROM Supplier"));
        assertThat(jpql.getAllValues()).noneMatch(q -> q.contains("ps.supplier"));
        assertThat(jpql.getAllValues()).anyMatch(q -> q.startsWith("DELETE FROM ProductSupplier"));
        assertThat(u.getEmail()).isEqualTo("deleted-7@local");
        assertThat(u.getPasswordHash()).isEqualTo("random-hash");
        assertThat(u.getStatus()).isEqualTo(UserStatus.DELETED);
        verify(userRepository).save(u);
    }

    @Test
    void wrongPassword_400_nothingDeleted() {
        User u = user(UserRole.USER, UserStatus.ACTIVE);
        when(encoder.matches("sai", "hash")).thenReturn(false);

        assertThatThrownBy(() -> service.delete(7L, "sai")).extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
        verify(em, never()).createQuery(anyString());
        verify(limiter).recordFailure("delete:7");
        assertThat(u.getStatus()).isEqualTo(UserStatus.ACTIVE);
    }

    @Test
    void admin_403() {
        user(UserRole.ADMIN, UserStatus.ACTIVE);

        assertThatThrownBy(() -> service.delete(7L, "x")).extracting("errorCode").isEqualTo(ErrorCode.FORBIDDEN);
        verify(em, never()).createQuery(anyString());
    }

    @Test
    void alreadyDeleted_404() {
        user(UserRole.USER, UserStatus.DELETED);

        assertThatThrownBy(() -> service.delete(7L, "x")).extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }
}
