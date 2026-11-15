package com.dropshipassistant.backend.dto.supplier;

import com.dropshipassistant.backend.entity.enums.PaymentMethod;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/**
 * Request #55 (POST) và #56 (PUT thay thế toàn bộ) của Admin (Contract V2.6, A.5).
 *
 * Quyết định kỹ thuật:
 * - Bean Validation như request cũ (lỗi → 400 VALIDATION_ERROR kèm fieldErrors), không dùng validator thủ công
 *   như ComplianceRuleValidator vì nhà cung cấp không có seeder đọc file cần chung bộ kiểm tra.
 * - Trường không bắt buộc nhận chuỗi rỗng (regex có nhánh {@code ^\s*$}), service lưu null: Frontend gửi
 *   nguyên form mà không phải xóa key rỗng.
 * - Không có {@code active}: bật/tắt chỉ qua #57/#58 để PUT không vô tình kích hoạt lại nhà cung cấp đã ngừng.
 * - Giới hạn mỗi phần tử danh sách (100/150 ký tự) và afterSalesPolicy 5000 ký tự là lựa chọn của Backend
 *   (yêu cầu chỉ chốt số phần tử), cùng mức với Product.category/description.
 */
public record SupplierRequest(

        // ---------- Định danh & pháp lý ----------
        @NotBlank(message = "Tên nhà cung cấp không được để trống")
        @Size(max = 255, message = "Tên nhà cung cấp tối đa 255 ký tự")
        String name,

        @Size(max = 255, message = "Tên tiếng Anh tối đa 255 ký tự")
        String englishName,

        @Size(max = 100, message = "Tên viết tắt tối đa 100 ký tự")
        String shortName,

        @Pattern(regexp = "^\\s*$|^\\d{10}(-\\d{3})?$",
                message = "Mã số thuế gồm 10 chữ số, hoặc 10 chữ số + '-' + 3 chữ số (chi nhánh)")
        String taxCode,

        @Size(max = 500, message = "Địa chỉ đăng ký kinh doanh tối đa 500 ký tự")
        String registeredAddress,

        @Size(max = 500, message = "Địa chỉ văn phòng/kho tối đa 500 ký tự")
        String address,

        @Size(max = 150, message = "Tên người đại diện pháp luật tối đa 150 ký tự")
        String legalRepName,

        @Size(max = 100, message = "Chức danh người đại diện tối đa 100 ký tự")
        String legalRepTitle,

        @Pattern(regexp = "^\\s*$|^https?://\\S+$",
                message = "Link giấy phép kinh doanh phải bắt đầu bằng http:// hoặc https://")
        @Size(max = 1000, message = "Link giấy phép kinh doanh tối đa 1000 ký tự")
        String businessLicenseUrl,

        // ---------- Liên hệ ----------
        @Size(max = 150, message = "Tên người phụ trách tối đa 150 ký tự")
        String contactName,

        @Size(max = 100, message = "Chức danh người phụ trách tối đa 100 ký tự")
        String contactTitle,

        @Pattern(regexp = "^\\s*$|^[0-9+()\\-\\s]{8,20}$",
                message = "Số di động chỉ gồm chữ số, dấu +, -, (), khoảng trắng và dài 8–20 ký tự")
        String phone,

        @Pattern(regexp = "^\\s*$|^[0-9+()\\-\\s]{8,20}$",
                message = "Số điện thoại bàn chỉ gồm chữ số, dấu +, -, (), khoảng trắng và dài 8–20 ký tự")
        String landline,

        @Email(message = "Email không đúng định dạng")
        @Size(max = 150, message = "Email tối đa 150 ký tự")
        String email,

        @Pattern(regexp = "^\\s*$|^https?://\\S+$", message = "Website phải bắt đầu bằng http:// hoặc https://")
        @Size(max = 1000, message = "Website tối đa 1000 ký tự")
        String link,

        // ---------- Tài chính & thanh toán ----------
        @Pattern(regexp = "^\\s*$|^\\d{1,30}$", message = "Số tài khoản chỉ gồm chữ số, tối đa 30 chữ số")
        String bankAccountNumber,

        @Size(max = 255, message = "Tên chủ tài khoản tối đa 255 ký tự")
        String bankAccountName,

        @Size(max = 150, message = "Tên ngân hàng tối đa 150 ký tự")
        String bankName,

        @Size(max = 150, message = "Chi nhánh ngân hàng tối đa 150 ký tự")
        String bankBranch,

        List<@NotNull(message = "Phương thức thanh toán không được rỗng") PaymentMethod> paymentMethods,

        @Size(max = 255, message = "Điều khoản thanh toán tối đa 255 ký tự")
        String paymentTerms,

        @DecimalMin(value = "0", message = "Hạn mức công nợ không được âm")
        @Digits(integer = 13, fraction = 2, message = "Hạn mức công nợ tối đa 13 chữ số phần nguyên và 2 chữ số lẻ")
        BigDecimal creditLimit,

        @Email(message = "Email nhận hóa đơn không đúng định dạng")
        @Size(max = 150, message = "Email nhận hóa đơn tối đa 150 ký tự")
        String invoiceEmail,

        @Size(max = 500, message = "Ghi chú thuế tối đa 500 ký tự")
        String taxNote,

        // ---------- Năng lực cung ứng ----------
        @Size(max = 20, message = "Tối đa 20 nhóm sản phẩm")
        List<@NotBlank(message = "Nhóm sản phẩm không được để trống")
             @Size(max = 100, message = "Mỗi nhóm sản phẩm tối đa 100 ký tự") String> productCategories,

        @Size(max = 500, message = "Năng lực cung ứng tối đa 500 ký tự")
        String supplyCapacity,

        @Min(value = 0, message = "Thời gian giao hàng không được âm")
        Integer leadTimeDays,

        @Min(value = 0, message = "MOQ không được âm")
        Integer moq,

        @Size(max = 20, message = "Tối đa 20 chứng nhận")
        List<@NotBlank(message = "Chứng nhận không được để trống")
             @Size(max = 150, message = "Mỗi chứng nhận tối đa 150 ký tự") String> certifications,

        @Size(max = 5000, message = "Chính sách hậu mãi tối đa 5000 ký tự")
        String afterSalesPolicy
) {

    /** Giữ quy tắc V2.0 "ít nhất một thông tin liên hệ", thêm số bàn: nhà cung cấp phải liên lạc được. */
    @JsonIgnore
    @AssertTrue(message = "Cần nhập ít nhất một thông tin liên hệ: số di động, số bàn, email, website hoặc địa chỉ")
    public boolean isContactProvided() {
        return hasText(phone) || hasText(landline) || hasText(email) || hasText(link) || hasText(address);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
