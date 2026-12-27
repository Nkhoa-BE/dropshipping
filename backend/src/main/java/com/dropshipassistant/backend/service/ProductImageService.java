package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductImage;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.ProductImageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Base64;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Ảnh sản phẩm do người bán tự thêm (Contract V2.16, A.4). */
@Service
@RequiredArgsConstructor
public class ProductImageService {

    static final int MAX_BYTES = 1024 * 1024;
    private static final Pattern DATA_URL = Pattern.compile("^data:image/(?:jpeg|png|webp);base64,");

    private final ProductImageRepository productImageRepository;

    /**
     * Trường image của #3, #6: null (hoặc không gửi) = giữ nguyên, chuỗi rỗng = gỡ ảnh, data URL = đặt ảnh mới.
     * Gọi trong transaction của ProductService, sau khi product đã có id.
     */
    void apply(Product product, String image) {
        if (image == null) {
            return;
        }
        byte[] data = image.isBlank() ? null : decode(image.trim());
        productImageRepository.deleteByProductId(product.getId());
        if (data == null) {
            product.setImageId(null);
            return;
        }
        String id = UUID.randomUUID().toString();
        productImageRepository.save(ProductImage.builder()
                .id(id).product(product).contentType(detectType(data)).data(data).build());
        product.setImageId(id);
    }

    /** #65 */
    @Transactional(readOnly = true)
    public ProductImage get(String imageId) {
        return productImageRepository.findById(imageId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy ảnh"));
    }

    static byte[] decode(String dataUrl) {
        Matcher m = DATA_URL.matcher(dataUrl);
        if (!m.find()) {
            throw invalid("Ảnh phải là JPG, PNG hoặc WebP");
        }
        byte[] data;
        try {
            data = Base64.getDecoder().decode(dataUrl.substring(m.end()));
        } catch (IllegalArgumentException ex) {
            throw invalid("Dữ liệu ảnh không hợp lệ");
        }
        if (data.length > MAX_BYTES) {
            throw invalid("Ảnh tối đa 1 MB");
        }
        if (detectType(data) == null) {
            throw invalid("Ảnh phải là JPG, PNG hoặc WebP");
        }
        return data;
    }

    /** Loại ảnh theo các byte đầu file, không tin loại client khai báo. null = không phải JPG, PNG, WebP. */
    static String detectType(byte[] d) {
        if (d.length > 3 && at(d, 0, 0xFF, 0xD8, 0xFF)) {
            return "image/jpeg";
        }
        if (d.length > 8 && at(d, 0, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)) {
            return "image/png";
        }
        if (d.length > 12 && at(d, 0, 'R', 'I', 'F', 'F') && at(d, 8, 'W', 'E', 'B', 'P')) {
            return "image/webp";
        }
        return null;
    }

    private static boolean at(byte[] d, int offset, int... expected) {
        for (int i = 0; i < expected.length; i++) {
            if ((d[offset + i] & 0xFF) != expected[i]) {
                return false;
            }
        }
        return true;
    }

    private static BusinessException invalid(String message) {
        return new BusinessException(ErrorCode.VALIDATION_ERROR, message);
    }
}
