package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.finance.EffectivenessResponse;
import com.dropshipassistant.backend.dto.finance.FinanceEntryRequest;
import com.dropshipassistant.backend.dto.finance.FinanceEntryResponse;
import com.dropshipassistant.backend.entity.Cost;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.Revenue;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.CostRepository;
import com.dropshipassistant.backend.repository.RevenueRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FinanceService {

    private final CostRepository costRepository;
    private final RevenueRepository revenueRepository;
    private final ProductService productService;

    // ===== Cost =====

    @Transactional
    public FinanceEntryResponse createCost(Long userId, Long productId, FinanceEntryRequest request) {
        Product product = productService.getOwnedProduct(userId, productId);
        Cost cost = Cost.builder()
                .product(product)
                .amount(request.amount())
                .description(request.description().trim())
                .date(request.date())
                .build();
        return FinanceEntryResponse.from(costRepository.save(cost));
    }

    @Transactional(readOnly = true)
    public List<FinanceEntryResponse> findCosts(Long userId, Long productId) {
        productService.getOwnedProduct(userId, productId);
        return costRepository.findByProductIdOrderByDateDescIdDesc(productId).stream()
                .map(FinanceEntryResponse::from)
                .toList();
    }

    @Transactional
    public void deleteCost(Long userId, Long costId) {
        Cost cost = costRepository.findByIdAndProductUserId(costId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy khoản chi phí"));
        costRepository.delete(cost);
    }

    // ===== Revenue =====

    @Transactional
    public FinanceEntryResponse createRevenue(Long userId, Long productId, FinanceEntryRequest request) {
        Product product = productService.getOwnedProduct(userId, productId);
        Revenue revenue = Revenue.builder()
                .product(product)
                .amount(request.amount())
                .description(request.description().trim())
                .date(request.date())
                .build();
        return FinanceEntryResponse.from(revenueRepository.save(revenue));
    }

    @Transactional(readOnly = true)
    public List<FinanceEntryResponse> findRevenues(Long userId, Long productId) {
        productService.getOwnedProduct(userId, productId);
        return revenueRepository.findByProductIdOrderByDateDescIdDesc(productId).stream()
                .map(FinanceEntryResponse::from)
                .toList();
    }

    @Transactional
    public void deleteRevenue(Long userId, Long revenueId) {
        Revenue revenue = revenueRepository.findByIdAndProductUserId(revenueId, userId)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy khoản doanh thu"));
        revenueRepository.delete(revenue);
    }

    // ===== Effectiveness =====

    @Transactional(readOnly = true)
    public EffectivenessResponse effectiveness(Long userId, Long productId) {
        productService.getOwnedProduct(userId, productId);
        BigDecimal totalCost = costRepository.sumAmountByProductId(productId);
        BigDecimal totalRevenue = revenueRepository.sumAmountByProductId(productId);
        return new EffectivenessResponse(productId, totalCost, totalRevenue, totalRevenue.subtract(totalCost));
    }
}
