package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.Supplier;

/**
 * Nhà cung cấp hệ thống "CJ Dropshipping" (V2.6): SupplierSeeder tạo sẵn, #51 gắn nguồn vào đó, Admin không
 * ngừng sử dụng và không đổi tên được.
 *
 * Nhận diện theo TÊN (không thêm cột cờ "hệ thống") vì tên đã UNIQUE và chỉ có một nhà cung cấp hệ thống; cột cờ
 * đáng làm khi có nhiều nhà cung cấp hệ thống. Vì nhận diện theo tên nên #56 phải chặn đổi tên CJ, nếu không
 * #51 sẽ không tìm thấy và tạo ra bản thứ hai.
 * Đặt ở tầng service (không ở SupplierSeeder) để CatalogService, AdminSupplierService và seeder cùng dùng mà
 * service không phụ thuộc ngược vào gói config.
 */
public final class CjSupplier {

    public static final String NAME = "CJ Dropshipping";
    public static final String LINK = "https://cjdropshipping.com";

    private CjSupplier() {
    }

    /** Chỉ điền thông tin công khai chắc chắn đúng; Admin bổ sung phần pháp lý/thanh toán qua #56. */
    public static Supplier newEntity() {
        return Supplier.builder()
                .name(NAME)
                .englishName(NAME)
                .shortName("CJ")
                .link(LINK)
                .active(true)
                .build();
    }

    public static boolean isCj(Supplier supplier) {
        return supplier != null && NAME.equalsIgnoreCase(supplier.getName());
    }
}
