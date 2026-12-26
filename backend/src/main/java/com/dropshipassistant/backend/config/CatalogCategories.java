package com.dropshipassistant.backend.config;

import java.util.List;
import java.util.stream.Stream;

/**
 * Tên danh mục hợp lệ của Kho sản phẩm (Contract F.8, V2.12 dòng 2). Chỉ một chỗ khai báo; seeder và test dùng chung.
 * Tên phải viết đúng chính tả như file seed của AI Service: 5 tên trang sức (V2.5) và 10 tên ngành lấy từ trường
 * {@code group} của ai-service/data/sources/cj_selected_categories.json. Gom 5 tên trang sức thành "Trang sức" là việc
 * hiển thị của Frontend, API không có trường nhóm.
 */
public final class CatalogCategories {

    /** 5 danh mục trang sức (V2.5). */
    public static final List<String> JEWELRY = List.of(
            "Nhẫn", "Bông tai", "Dây chuyền & mặt dây", "Vòng tay", "Bộ trang sức");

    /** 10 ngành khác (V2.12 dòng 2). */
    public static final List<String> INDUSTRIES = List.of(
            "Đồ gia dụng nhà bếp", "Đồ gia đình", "Mỹ phẩm và chăm sóc da", "Thời trang nam", "Thời trang nữ",
            "Đồ chơi trẻ em", "Thể thao và dã ngoại", "Điện tử nhỏ", "Văn phòng phẩm", "Thú cưng");

    /** 15 tên, theo thứ tự F.8: trang sức trước, ngành sau. */
    public static final List<String> ALL = Stream.concat(JEWELRY.stream(), INDUSTRIES.stream()).toList();

    private CatalogCategories() {
    }
}
