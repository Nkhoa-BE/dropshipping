package com.dropshipassistant.backend.repository;

import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** #37 không lọc: mới nhất trước, trùng createdAt thì id giảm dần (cùng quy ước các danh sách khác). */
    List<User> findAllByOrderByCreatedAtDescIdDesc();

    /** #37 không lọc (V2.4 dòng 20): bỏ tài khoản DELETED. */
    List<User> findByStatusNotOrderByCreatedAtDescIdDesc(UserStatus status);

    /** #37 có query status. */
    List<User> findByStatusOrderByCreatedAtDescIdDesc(UserStatus status);

    /** #43 users.active, users.locked (số hiện tại). users.total dùng count() có sẵn. */
    long countByStatus(UserStatus status);

    /** #43 users.total (V2.4 dòng 20): không tính tài khoản DELETED. */
    long countByStatusNot(UserStatus status);

    /** #43 users.newInPeriod: tài khoản tạo trong khoảng; start/end null = không giới hạn (giống summarize). */
    @Query("""
            SELECT COUNT(u) FROM User u
            WHERE (:start IS NULL OR u.createdAt >= :start)
              AND (:end IS NULL OR u.createdAt < :end)
            """)
    long countCreatedBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);
}