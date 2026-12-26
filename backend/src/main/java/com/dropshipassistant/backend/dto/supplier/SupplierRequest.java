package com.dropshipassistant.backend.dto.supplier;

import com.dropshipassistant.backend.entity.enums.PaymentMethod;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Request #55 (POST) và #56 (PUT thay thế toàn bộ) của Admin (Contract V2.7, A.5).
 *
 * Quyết định kỹ thuật:
 * - Bean Validation như request cũ (lỗi → 400 VALIDATION_ERROR kèm fieldErrors), không dùng validator thủ công
 *   như ComplianceRuleValidator vì nhà cung cấp không có seeder đọc file cần chung bộ kiểm tra.
 * - Trường không bắt buộc nhận chuỗi rỗng (regex có nhánh {@code ^\s*$}), service lưu null: Frontend gửi
 *   nguyên form mà không phải xóa key rỗng.
 * - Không có {@code active}: bật/tắt chỉ qua #57/#58 để PUT không vô tình kích hoạt lại nhà cung cấp đã ngừng.
 * - V2.7: bỏ 12 trường pháp lý/tài chính chi tiết và landline (gộp vào phone). JSON gửi kèm các key đã bỏ bị
 *   Jackson bỏ qua (Spring Boot mặc định không báo lỗi thuộc tính lạ), nên Frontend cũ không bị 400.
 */
public record SupplierRequest(

        // ---------- Định danh ----------
        @NotBlank(message = "Tên nhà cung cấp không được để trống")
        @Size(max = 255, message = "Tên nhà cung cấp tối đa 255 ký tự")
        String name,

        @Size(max = 500, message = "Địa chỉ đăng ký kinh doanh tối đa 500 ký tự")
        String registeredAddress,

        @Size(max = 500, message = "Địa chỉ văn phòng/kho tối đa 500 ký tự")
        String address,

        // ---------- Liên hệ ----------
        @Size(max = 150, message = "Tên người phụ trách tối đa 150 ký tự")
        String contactName,

        @Size(max = 100, message = "Chức danh người phụ trách tối đa 100 ký tự")
        String contactTitle,

        @Pattern(regexp = "^\\s*$|^[0-9+()\\-\\s]{8,20}$",
                message = "Số điện thoại chỉ gồm chữ số, dấu +, -, (), khoảng trắng và dài 8–20 ký tự")
        String phone,

        @Email(message = "Email không đúng định dạng")
        @Size(max = 150, message = "Email tối đa 150 ký tự")
        String email,

        @Pattern(regexp = "^\\s*$|^https?://\\S+$", message = "Website phải bắt đầu bằng http:// hoặc https://")
        @Size(max = 1000, message = "Website tối đa 1000 ký tự")
        String link,

        // ---------- Ngân hàng & thanh toán ----------
        @Pattern(regexp = "^\\s*$|^\\d{1,30}$", message = "Số tài khoản chỉ gồm chữ số, tối đa 30 chữ số")
        String bankAccountNumber,

        @Size(max = 255, message = "Tên chủ tài khoản tối đa 255 ký tự")
        String bankAccountName,

        @Size(max = 150, message = "Tên ngân hàng tối đa 150 ký tự")
        String bankName,

        @Size(max = 150, message = "Chi nhánh ngân hàng tối đa 150 ký tự")
        String bankBranch,

        List<@NotNull(message = "Phương thức thanh toán không được rỗng") PaymentMethod> paymentMethods,

        // ---------- Năng lực cung ứng ----------
        @Size(max = 20, message = "Tối đa 20 nhóm sản phẩm")
        List<@NotBlank(message = "Nhóm sản phẩm không được để trống")
             @Size(max = 100, message = "Mỗi nhóm sản phẩm tối đa 100 ký tự") String> productCategories,

        @Size(max = 500, message = "Năng lực cung ứng tối đa 500 ký tự")
        String supplyCapacity,

        @Min(value = 0, message = "Thời gian giao hàng không được âm")
        Integer leadTimeDays,

        @Min(value = 0, message = "MOQ không được âm")
        Integer moq
) {

    /**
     * V2.7: liên hệ = phone, email hoặc link. Địa chỉ không còn tính vì không liên lạc ngay được; số bàn đã gộp
     * vào phone.
     */
    @JsonIgnore
    @AssertTrue(message = "Cần nhập ít nhất một thông tin liên hệ: số điện thoại, email hoặc website")
    public boolean isContactProvided() {
        return hasText(phone) || hasText(email) || hasText(link);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
