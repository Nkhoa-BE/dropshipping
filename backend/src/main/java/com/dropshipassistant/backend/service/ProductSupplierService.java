package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.product.ProductResponse;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierCreateRequest;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierResponse;
import com.dropshipassistant.backend.dto.productsource.ProductSupplierUpdateRequest;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductSupplier;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductSupplierService {

    private final ProductSupplierRepository productSupplierRepository;
    private final ProductRepository productRepository;
    private final ProductService productService;
    private final SupplierService supplierService;

    /**
     * #12 (V2.6): giữ kiểm tra sở hữu SẢN PHẨM (404); nhà cung cấp dùng chung chỉ cần tồn tại (404) và đang dùng
     * (400 INVALID_STATE). #13–#16 không kiểm tra active: liên kết cũ tới nhà cung cấp đã ngừng vẫn sửa giá,
     * gỡ, áp giá vốn được — người bán cần gỡ hoặc dùng nốt nguồn đó, chặn lại thì kẹt dữ liệu.
     */
    @Transactional
    public ProductSupplierResponse create(Long userId, Long productId, ProductSupplierCreateRequest request) {
        Product product = productService.getOwnedProduct(userId, productId);
        Supplier supplier = supplierService.getActiveSupplier(request.supplierId());

        if (productSupplierRepository.existsByProductIdAndSupplierId(productId, supplier.getId())) {
            throw BusinessException.conflict("Nhà cung cấp này đã được gắn với sản phẩm");
        }

        ProductSupplier ps = ProductSupplier.builder()
                .product(product)
                .supplier(supplier)
                .sourcePrice(request.sourcePrice())
                .build();
        return ProductSupplierResponse.from(productSupplierRepository.save(ps));
    }

    @Transactional(readOnly = true)
    public List<ProductSupplierResponse> findByProduct(Long userId, Long productId) {
        productService.getOwnedProduct(userId, productId);
        return productSupplierRepository.findByProductIdOrderByCreatedAtDescIdDesc(productId).stream()
                .map(ProductSupplierResponse::from)
                .toList();
    }

    @Transactional
    public ProductSupplierResponse update(Long userId, Long id, ProductSupplierUpdateRequest request) {
        ProductSupplier ps = getOwned(userId, id);
        ps.setSourcePrice(request.sourcePrice());
        return ProductSupplierResponse.from(productSupplierRepository.saveAndFlush(ps));
    }

    @Transactional
    public void delete(Long userId, Long id) {
        productSupplierRepository.delete(getOwned(userId, id));
    }

    @Transactional
    public ProductResponse applyCost(Long userId, Long id) {
        ProductSupplier ps = getOwned(userId, id);
        Product product = ps.getProduct();
        product.setCost(ps.getSourcePrice());
        return ProductResponse.from(productRepository.saveAndFlush(product));
    }

    private ProductSupplier getOwned(Long userId, Long id) {
        return productSupplierRepository.findByIdAndProductUserId(id, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy liên kết nguồn cung"));
    }
}
