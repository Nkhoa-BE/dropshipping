package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.supplier.SupplierDetailResponse;
import com.dropshipassistant.backend.dto.supplier.SupplierRequest;
import com.dropshipassistant.backend.dto.supplier.SupplierSummaryResponse;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.entity.enums.PaymentMethod;
import com.dropshipassistant.backend.exception.BusinessException;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * API #53–#58 (Contract V2.6, A.9): Admin quản lý nhà cung cấp dùng chung. Quyền ADMIN do SecurityConfig áp cho
 * /api/admin/**.
 *
 * Quyết định kỹ thuật:
 * - Không có DELETE: ngừng sử dụng (#57) giữ được liên kết nguồn hàng cũ và giá vốn đã chụp; xóa cứng sẽ
 *   cascade xóa nguồn hàng của người bán (ON DELETE CASCADE ở product_suppliers).
 * - #57/#58 idempotent (gọi lặp lại vẫn 200, giữ trạng thái) như #38/#39.
 * - Trùng tên/mã số thuế: kiểm tra trước để trả câu 409 cụ thể; UNIQUE trong CSDL chặn hai request cùng lúc,
 *   lỗi đó cũng trả 409 (bắt DataIntegrityViolationException tại saveAndFlush) thay vì 500.
 * - linkedProductCount chỉ là con số tổng: Admin không xem được dữ liệu kinh doanh của người bán (A.3 Admin).
 */
@Service
@RequiredArgsConstructor
public class AdminSupplierService {

    static final String DUPLICATE_NAME = "Tên nhà cung cấp đã tồn tại (so sánh không phân biệt hoa thường và dấu, "
            + "ví dụ \"Xưởng A\" trùng \"Xuong A\")";
    static final String DUPLICATE_TAX_CODE = "Mã số thuế đã được dùng cho nhà cung cấp khác";
    static final String DUPLICATE_RACE = "Tên hoặc mã số thuế nhà cung cấp đã tồn tại";
    static final String CJ_CANNOT_DEACTIVATE = "Không thể ngừng sử dụng nhà cung cấp hệ thống " + CjSupplier.NAME;
    static final String CJ_CANNOT_RENAME = "Không thể đổi tên nhà cung cấp hệ thống " + CjSupplier.NAME;

    private final SupplierRepository supplierRepository;
    private final ProductSupplierRepository productSupplierRepository;
    private final JsonMapper jsonMapper;

    /** #53: active null → tất cả; q tìm trong tên hoặc mã số thuế (thoát ký tự đại diện như #49). */
    @Transactional(readOnly = true)
    public List<SupplierSummaryResponse> findAll(Boolean active, String q) {
        Map<Long, Long> counts = SupplierService.toMap(productSupplierRepository.countLinksPerSupplier());
        return supplierRepository.search(active, CatalogService.toLikePattern(q)).stream()
                .map(s -> SupplierSummaryResponse.forAdmin(s, counts.getOrDefault(s.getId(), 0L)))
                .toList();
    }

    /** #54. */
    @Transactional(readOnly = true)
    public SupplierDetailResponse findById(Long id) {
        return toDetail(getSupplier(id));
    }

    /** #55: 201; trùng tên hoặc mã số thuế → 409. */
    @Transactional
    public SupplierDetailResponse create(SupplierRequest request) {
        String name = request.name().trim();
        String taxCode = blankToNull(request.taxCode());
        if (supplierRepository.existsByName(name)) {
            throw BusinessException.conflict(DUPLICATE_NAME);
        }
        if (taxCode != null && supplierRepository.existsByTaxCode(taxCode)) {
            throw BusinessException.conflict(DUPLICATE_TAX_CODE);
        }
        Supplier supplier = Supplier.builder().active(true).build();
        apply(supplier, request, name, taxCode);
        return toDetail(saveAndFlush(supplier));
    }

    /** #56: PUT thay thế toàn bộ (trừ active); không tồn tại → 404; trùng → 409; đổi tên CJ → 400. */
    @Transactional
    public SupplierDetailResponse update(Long id, SupplierRequest request) {
        Supplier supplier = getSupplier(id);
        String name = request.name().trim();
        String taxCode = blankToNull(request.taxCode());
        if (CjSupplier.isCj(supplier) && !CjSupplier.NAME.equals(name)) {
            throw BusinessException.invalidState(CJ_CANNOT_RENAME);
        }
        if (supplierRepository.existsByNameAndIdNot(name, id)) {
            throw BusinessException.conflict(DUPLICATE_NAME);
        }
        if (taxCode != null && supplierRepository.existsByTaxCodeAndIdNot(taxCode, id)) {
            throw BusinessException.conflict(DUPLICATE_TAX_CODE);
        }
        apply(supplier, request, name, taxCode);
        return toDetail(saveAndFlush(supplier));
    }

    /** #57: CJ → 400 INVALID_STATE; đã ngừng → 200 giữ nguyên. Liên kết nguồn hàng cũ không bị đụng tới. */
    @Transactional
    public SupplierDetailResponse deactivate(Long id) {
        Supplier supplier = getSupplier(id);
        if (CjSupplier.isCj(supplier)) {
            throw BusinessException.invalidState(CJ_CANNOT_DEACTIVATE);
        }
        supplier.setActive(false);
        return toDetail(supplierRepository.saveAndFlush(supplier));
    }

    /** #58: đang dùng → 200 giữ nguyên. */
    @Transactional
    public SupplierDetailResponse activate(Long id) {
        Supplier supplier = getSupplier(id);
        supplier.setActive(true);
        return toDetail(supplierRepository.saveAndFlush(supplier));
    }

    private Supplier getSupplier(Long id) {
        return supplierRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound(SupplierService.NOT_FOUND));
    }

    private SupplierDetailResponse toDetail(Supplier supplier) {
        return SupplierDetailResponse.forAdmin(supplier, productSupplierRepository.countBySupplierId(supplier.getId()));
    }

    private Supplier saveAndFlush(Supplier supplier) {
        try {
            return supplierRepository.saveAndFlush(supplier);
        } catch (DataIntegrityViolationException ex) {
            throw BusinessException.conflict(DUPLICATE_RACE);
        }
    }

    /** Chuẩn hóa: trim, chuỗi rỗng → null, email chữ thường, danh sách bỏ trùng (giữ thứ tự), rỗng → null. */
    private void apply(Supplier s, SupplierRequest r, String name, String taxCode) {
        s.setName(name);
        s.setEnglishName(blankToNull(r.englishName()));
        s.setShortName(blankToNull(r.shortName()));
        s.setTaxCode(taxCode);
        s.setRegisteredAddress(blankToNull(r.registeredAddress()));
        s.setAddress(blankToNull(r.address()));
        s.setLegalRepName(blankToNull(r.legalRepName()));
        s.setLegalRepTitle(blankToNull(r.legalRepTitle()));
        s.setBusinessLicenseUrl(blankToNull(r.businessLicenseUrl()));

        s.setContactName(blankToNull(r.contactName()));
        s.setContactTitle(blankToNull(r.contactTitle()));
        s.setPhone(blankToNull(r.phone()));
        s.setLandline(blankToNull(r.landline()));
        s.setEmail(lowerOrNull(r.email()));
        s.setLink(blankToNull(r.link()));

        s.setBankAccountNumber(blankToNull(r.bankAccountNumber()));
        s.setBankAccountName(blankToNull(r.bankAccountName()));
        s.setBankName(blankToNull(r.bankName()));
        s.setBankBranch(blankToNull(r.bankBranch()));
        s.setPaymentMethods(toJson(r.paymentMethods() == null ? null
                : r.paymentMethods().stream().map(PaymentMethod::name).toList()));
        s.setPaymentTerms(blankToNull(r.paymentTerms()));
        s.setCreditLimit(r.creditLimit());
        s.setInvoiceEmail(lowerOrNull(r.invoiceEmail()));
        s.setTaxNote(blankToNull(r.taxNote()));

        s.setProductCategories(toJson(r.productCategories()));
        s.setSupplyCapacity(blankToNull(r.supplyCapacity()));
        s.setLeadTimeDays(r.leadTimeDays());
        s.setMoq(r.moq());
        s.setCertifications(toJson(r.certifications()));
        s.setAfterSalesPolicy(blankToNull(r.afterSalesPolicy()));
    }

    /** null/rỗng lưu null (không lưu "[]"), để hai nhà cung cấp "không có" không bị lưu hai kiểu khác nhau. */
    private String toJson(List<String> values) {
        if (values == null) {
            return null;
        }
        Set<String> unique = new LinkedHashSet<>();
        for (String v : values) {
            unique.add(v.trim());
        }
        return unique.isEmpty() ? null : jsonMapper.writeValueAsString(unique);
    }

    private static String lowerOrNull(String value) {
        String v = blankToNull(value);
        return v == null ? null : v.toLowerCase(Locale.ROOT);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
