package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.entity.enums.PaymentMethod;

/**
 * Nhà cung cấp hệ thống "CJ Dropshipping" (V2.6, bổ sung thông tin tham khảo ở V2.7): SupplierSeeder tạo sẵn và
 * điền thông tin tham khảo, #51 gắn nguồn vào đó, Admin không ngừng sử dụng và không đổi tên được.
 *
 * Nhận diện theo TÊN (không thêm cột cờ "hệ thống") vì tên đã UNIQUE và chỉ có một nhà cung cấp hệ thống; cột cờ
 * đáng làm khi có nhiều nhà cung cấp hệ thống. Vì nhận diện theo tên nên #56 phải chặn đổi tên CJ, nếu không
 * #51 sẽ không tìm thấy và tạo ra bản thứ hai.
 * Đặt ở tầng service (không ở SupplierSeeder) để CatalogService, AdminSupplierService và seeder cùng dùng mà
 * service không phụ thuộc ngược vào gói config.
 *
 * Thông tin tham khảo chỉ gồm điều chắc chắn đúng về CJ (website, nền tảng dropshipping, nhận chuyển khoản);
 * KHÔNG đặt thời gian giao, MOQ, ngân hàng, người liên hệ vì không có nguồn xác thực — Admin tự nhập.
 */
public final class CjSupplier {

    public static final String NAME = "CJ Dropshipping";
    public static final String LINK = "https://cjdropshipping.com";
    public static final PaymentMethod REFERENCE_PAYMENT_METHOD = PaymentMethod.BANK_TRANSFER;
    public static final String REFERENCE_SUPPLY_CAPACITY =
            "Nền tảng dropshipping, giao hàng trực tiếp đến khách (thông tin tham khảo)";

    private CjSupplier() {
    }

    /** Bản ghi tối thiểu (tên, website); thông tin tham khảo khác do SupplierSeeder điền. */
    public static Supplier newEntity() {
        return Supplier.builder()
                .name(NAME)
                .link(LINK)
                .active(true)
                .build();
    }

    public static boolean isCj(Supplier supplier) {
        return supplier != null && NAME.equalsIgnoreCase(supplier.getName());
    }
}
