package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.entity.ProductImage;
import com.dropshipassistant.backend.service.ProductImageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/** #65 (Contract V2.16): trả file ảnh cho thẻ img, công khai theo UUID ngẫu nhiên (SecurityConfig). */
@RestController
@RequestMapping(ProductImageController.PATH)
@RequiredArgsConstructor
public class ProductImageController {

    public static final String PATH = "/api/product-images";

    private final ProductImageService productImageService;

    @GetMapping("/{imageId}")
    public ResponseEntity<byte[]> get(@PathVariable String imageId) {
        ProductImage image = productImageService.get(imageId);
        // Thay ảnh là đổi UUID nên nội dung ở một đường dẫn không bao giờ đổi
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.getContentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .body(image.getData());
    }
}
