package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.product.ProductRequest;
import com.dropshipassistant.backend.dto.product.ProductResponse;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.ContentRepository;
import com.dropshipassistant.backend.repository.CostRepository;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.RevenueRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final CostRepository costRepository;
    private final RevenueRepository revenueRepository;
    private final ContentRepository contentRepository;

    @Transactional
    public ProductResponse create(Long userId, ProductRequest request) {
        Product product = Product.builder()
                .user(userRepository.getReferenceById(userId))
                .name(request.name().trim())
                .price(request.price())
                .description(normalizeOptional(request.description()))
                .category(normalizeOptional(request.category()))
                .build();
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> findAll(Long userId) {
        return productRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(ProductResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductResponse findById(Long userId, Long productId) {
        return ProductResponse.from(getOwnedProduct(userId, productId));
    }

    @Transactional
    public ProductResponse update(Long userId, Long productId, ProductRequest request) {
        Product product = getOwnedProduct(userId, productId);
        product.setName(request.name().trim());
        product.setPrice(request.price());
        product.setDescription(normalizeOptional(request.description()));
        product.setCategory(normalizeOptional(request.category()));
        return ProductResponse.from(productRepository.saveAndFlush(product));
    }

    @Transactional
    public void delete(Long userId, Long productId) {
        Product product = getOwnedProduct(userId, productId);

        List<String> blockers = new ArrayList<>();
        if (costRepository.existsByProductId(productId)) {
            blockers.add("chi phí");
        }
        if (revenueRepository.existsByProductId(productId)) {
            blockers.add("doanh thu");
        }
        if (contentRepository.existsByProductId(productId)) {
            blockers.add("nội dung");
        }
        if (!blockers.isEmpty()) {
            throw BusinessException.conflict("Sản phẩm đã có " + joinVietnamese(blockers) + ", không thể xóa");
        }

        productRepository.delete(product);
    }

    Product getOwnedProduct(Long userId, Long productId) {
        return productRepository.findByIdAndUserId(productId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy sản phẩm"));
    }

    private String normalizeOptional(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private String joinVietnamese(List<String> items) {
        if (items.size() == 1) {
            return items.get(0);
        }
        return String.join(", ", items.subList(0, items.size() - 1)) + " và " + items.get(items.size() - 1);
    }
}