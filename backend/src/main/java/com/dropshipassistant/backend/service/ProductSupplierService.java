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

    @Transactional
    public ProductSupplierResponse create(Long userId, Long productId, ProductSupplierCreateRequest request) {
        Product product = productService.getOwnedProduct(userId, productId);
        Supplier supplier = supplierService.getOwnedSupplier(userId, request.supplierId());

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
