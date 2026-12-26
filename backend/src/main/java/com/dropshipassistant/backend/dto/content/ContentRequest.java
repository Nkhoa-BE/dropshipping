package com.dropshipassistant.backend.dto.content;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Request #21 và đồng thời là BỘ QUY TẮC NỘI DUNG DUY NHẤT (Contract A.11).
 * Phản hồi /content/generate được chuyển thành record này và kiểm tra bằng cùng các annotation
 * (bước 5b), nên nội dung AI tạo luôn sửa và lưu lại được qua #21.
 * Ràng buộc trên phần tử (List<@NotBlank ...>) báo lỗi theo vị trí, ví dụ field "keywords[1]".
 */
public record ContentRequest(

        @NotBlank(message = "Tiêu đề không được để trống")
        @Size(max = 255, message = "Tiêu đề tối đa 255 ký tự")
        String title,

        @NotBlank(message = "Mô tả không được để trống")
        @Size(max = 5000, message = "Mô tả tối đa 5000 ký tự")
        String description,

        @Size(max = 30, message = "Tối đa 30 từ khóa")
        List<
                @NotBlank(message = "Từ khóa không được rỗng")
                @Size(max = 100, message = "Mỗi từ khóa tối đa 100 ký tự")
                @Pattern(regexp = "[^,]*", message = "Từ khóa không được chứa dấu phẩy")
                String> keywords,

        @Size(max = 30, message = "Tối đa 30 hashtag")
        List<
                @NotBlank(message = "Hashtag không được rỗng")
                @Size(max = 100, message = "Mỗi hashtag tối đa 100 ký tự")
                @Pattern(regexp = "[^,]*", message = "Hashtag không được chứa dấu phẩy")
                String> hashtags
) {
}
