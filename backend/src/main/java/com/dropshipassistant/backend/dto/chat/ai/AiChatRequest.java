package com.dropshipassistant.backend.dto.chat.ai;

import com.dropshipassistant.backend.dto.dashboard.DashboardSnapshot;

import java.math.BigDecimal;
import java.util.List;

/**
 * Request C.5 POST /chat (Contract V2.15). product = null khi câu hỏi không gắn sản phẩm.
 * Không gửi shippingFee, adCostPerOrder, otherCostPerOrder, platformFeePercent: hệ thống không có các trường này.
 */
public record AiChatRequest(String message, List<HistoryItem> history, Product product, DashboardSnapshot dashboard) {

    /** role chữ thường: "user" hoặc "assistant". */
    public record HistoryItem(String role, String content) {
    }

    /** overallScore: điểm tổng của lần phân tích mới nhất (#17), null nếu chưa phân tích. cost null khi chưa áp giá vốn. */
    public record Product(Long productId, String name, String category, String description, BigDecimal price,
                          BigDecimal cost, String referenceId, BigDecimal overallScore) {
    }
}
