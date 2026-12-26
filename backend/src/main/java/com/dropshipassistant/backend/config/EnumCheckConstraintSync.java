package com.dropshipassistant.backend.config;

import com.dropshipassistant.backend.entity.enums.AiFeature;
import com.dropshipassistant.backend.entity.enums.ChatRole;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Đồng bộ ràng buộc CHECK của cột enum với các giá trị enum hiện tại, chạy một lần khi khởi động.
 * <p>
 * Lý do: với MySQL từ 8.0.16, Hibernate tạo cột {@code @Enumerated(STRING)} dạng VARCHAR kèm
 * {@code CHECK (cột IN (...các giá trị lúc tạo bảng))}. {@code ddl-auto=update} không sửa CHECK đã có, nên khi enum thêm
 * giá trị (V2.13 thêm {@code AiFeature.COMPLIANCE_SUGGEST}) MySQL từ chối INSERT (lỗi 3819). Với ai_usage_logs,
 * AiGateway bắt lỗi ghi log để không làm hỏng kết quả người dùng nhận, nên #61 vẫn trả 200 mà không có dòng log
 * nào và #43 đếm 0.
 * <p>
 * Cách sửa: CHECK nào của cột thiếu giá trị enum thì xóa và tạo lại (giữ tên) với đủ giá trị hiện tại. CSDL tạo mới đã
 * có CHECK đủ giá trị nên không làm gì. Chạy trong {@link SmartInitializingSingleton}: sau khi Hibernate cập nhật
 * schema, trước khi web server nhận request.
 * <p>
 * Thêm giá trị vào enum nào được lưu xuống CSDL thì khai báo cột đó vào {@link #COLUMNS}.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EnumCheckConstraintSync implements SmartInitializingSingleton {

    record EnumColumn(String table, String column, List<String> values) {
        static EnumColumn of(String table, String column, Class<? extends Enum<?>> type) {
            return new EnumColumn(table, column, Arrays.stream(type.getEnumConstants()).map(Enum::name).toList());
        }
    }

    static final List<EnumColumn> COLUMNS = List.of(
            EnumColumn.of("ai_usage_logs", "feature", AiFeature.class),   // V2.15 thêm CHATBOT
            EnumColumn.of("chat_messages", "role", ChatRole.class));      // V2.15, bảng mới

    static final String FIND_CHECKS = """
            SELECT cc.CONSTRAINT_NAME AS name, cc.CHECK_CLAUSE AS clause
            FROM information_schema.TABLE_CONSTRAINTS tc
            JOIN information_schema.CHECK_CONSTRAINTS cc
              ON cc.CONSTRAINT_SCHEMA = tc.CONSTRAINT_SCHEMA AND cc.CONSTRAINT_NAME = tc.CONSTRAINT_NAME
            WHERE tc.CONSTRAINT_SCHEMA = DATABASE() AND tc.TABLE_NAME = ? AND tc.CONSTRAINT_TYPE = 'CHECK'
            """;

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void afterSingletonsInstantiated() {
        COLUMNS.forEach(this::sync);
    }

    void sync(EnumColumn c) {
        try {
            for (Map<String, Object> row : jdbcTemplate.queryForList(FIND_CHECKS, c.table())) {
                String name = String.valueOf(row.get("name"));
                String clause = String.valueOf(row.get("clause"));
                if (!clause.contains("`" + c.column() + "`")) {
                    continue;
                }
                List<String> missing = c.values().stream().filter(v -> !mentions(clause, v)).toList();
                if (missing.isEmpty()) {
                    continue;
                }
                log.warn("CHECK {} của {}.{} thiếu giá trị {} ({}); tạo lại với đủ giá trị enum hiện tại",
                        name, c.table(), c.column(), missing, clause);
                jdbcTemplate.execute("ALTER TABLE " + quote(c.table()) + " DROP CHECK " + quote(name));
                jdbcTemplate.execute("ALTER TABLE " + quote(c.table()) + " ADD CONSTRAINT " + quote(name)
                        + " CHECK (" + quote(c.column()) + " IN ("
                        + c.values().stream().map(v -> "'" + v + "'").collect(Collectors.joining(", ")) + "))");
            }
        } catch (DataAccessException ex) {
            // Không chặn khởi động; ghi rõ để biết vì sao INSERT giá trị enum mới có thể bị từ chối.
            log.error("Không đồng bộ được CHECK của {}.{} với enum hiện tại", c.table(), c.column(), ex);
        }
    }

    /** Giá trị đứng riêng trong mệnh đề CHECK (COMPLIANCE_CHECK không khớp nhầm bên trong tên dài hơn). */
    private static boolean mentions(String clause, String value) {
        return Pattern.compile("(?<![A-Za-z0-9_])" + Pattern.quote(value) + "(?![A-Za-z0-9_])").matcher(clause).find();
    }

    private static String quote(String identifier) {
        return "`" + identifier.replace("`", "``") + "`";
    }
}
