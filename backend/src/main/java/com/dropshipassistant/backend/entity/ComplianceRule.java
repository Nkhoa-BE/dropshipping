package com.dropshipassistant.backend.entity;

import com.dropshipassistant.backend.entity.enums.RuleSeverity;
import com.dropshipassistant.backend.entity.enums.RuleType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;

@Entity
@Table(name = "compliance_rules")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ComplianceRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "rule_code", nullable = false, unique = true, updatable = false, length = 50)
    private String ruleCode;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "rule_type", nullable = false, length = 20)
    @Builder.Default
    private RuleType ruleType = RuleType.KEYWORD;

    @Column(name = "keywords", nullable = false, columnDefinition = "JSON")
    private String keywords;

    /** Mảng JSON các trường áp dụng (title, description, keywords, hashtags); null = cả 4 trường. */
    @Column(name = "fields", columnDefinition = "JSON")
    private String fields;

    /** Mảng JSON các cụm từ ngoại lệ; null hoặc [] = không có ngoại lệ. */
    @Column(name = "exceptions", columnDefinition = "JSON")
    private String exceptions;

    /** Căn cứ pháp lý hoặc chính sách sàn; chỉ lưu ở Backend, không gửi sang AI Service. */
    @Column(name = "legal_reference", length = 500)
    private String legalReference;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "severity", nullable = false, length = 20)
    private RuleSeverity severity;

    @Column(name = "message", nullable = false, length = 500)
    private String message;

    @Column(name = "active", nullable = false)
    @Builder.Default
    private Boolean active = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}