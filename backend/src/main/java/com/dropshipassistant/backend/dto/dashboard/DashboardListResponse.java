package com.dropshipassistant.backend.dto.dashboard;

import java.time.LocalDate;
import java.util.List;

public record DashboardListResponse<T>(
        LocalDate from,
        LocalDate to,
        List<T> items
) {
}
