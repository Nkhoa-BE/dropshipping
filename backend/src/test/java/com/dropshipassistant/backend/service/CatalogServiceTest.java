package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.dto.catalog.AdoptCatalogRequest;
import com.dropshipassistant.backend.dto.catalog.CatalogDetailResponse;
import com.dropshipassistant.backend.dto.catalog.CatalogItemResponse;
import com.dropshipassistant.backend.dto.catalog.CatalogListResponse;
import com.dropshipassistant.backend.dto.product.ProductResponse;
import com.dropshipassistant.backend.entity.CatalogProduct;
import com.dropshipassistant.backend.entity.Product;
import com.dropshipassistant.backend.entity.ProductSupplier;
import com.dropshipassistant.backend.entity.Supplier;
import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.exception.ErrorCode;
import com.dropshipassistant.backend.repository.CatalogProductRepository;
import com.dropshipassistant.backend.repository.ProductReference;
import com.dropshipassistant.backend.repository.ProductRepository;
import com.dropshipassistant.backend.repository.ProductSupplierRepository;
import com.dropshipassistant.backend.repository.SupplierRepository;
import com.dropshipassistant.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra #49–#51 (Contract A.12): hạng toàn kho có đồng hạng, quy đổi VND, adoptedProductId chỉ của
 * người đang đăng nhập, sort/q, chọn bán trong một giao dịch, 409 cả hai lớp, 404.
 */
class CatalogServiceTest {

    private static final Long USER_ID = 7L;

    private CatalogProductRepository catalogRepository;
    private ProductRepository productRepository;
    private SupplierRepository supplierRepository;
    private ProductSupplierRepository productSupplierRepository;
    private UserRepository userRepository;
    private CatalogService service;

    record Ref(String getReferenceId, Long getProductId) implements ProductReference { }

    @BeforeEach
    void setUp() {
        catalogRepository = mock(CatalogProductRepository.class);
        productRepository = mock(ProductRepository.class);
        supplierRepository = mock(SupplierRepository.class);
        productSupplierRepository = mock(ProductSupplierRepository.class);
        userRepository = mock(UserRepository.class);
        service = new CatalogService(catalogRepository, productRepository, supplierRepository,
                productSupplierRepository, userRepository,
                new CatalogPricing(new BigDecimal("26050"), "2026-10-22"));
        when(userRepository.getReferenceById(USER_ID)).thenReturn(User.builder().id(USER_ID).build());
    }

    /** Giá theo ví dụ A.12: 86,38 USD → 2.250.199 → 2.250.000 ₫; 5,99 USD → 156.039,5 → 156.000 ₫. */
    private static CatalogProduct item(long id, String pid, String score) {
        return CatalogProduct.builder().id(id).referenceId(pid).name("Ring " + id).category("Nhẫn")
                .description("Mô tả " + id)
                .sourceCostUsd(new BigDecimal("5.99")).suggestedPriceUsd(new BigDecimal("86.38")).listedNum(2)
                .overallScore(new BigDecimal(score)).competitivenessScore(new BigDecimal("70.10"))
                .imageUrl("https://cf.cjdropshipping.com/" + pid + ".jpg").build();
    }

    @Test
    void list_rankOverWholeCatalogWithTies_vnd_andAdoptedOfCurrentUserOnly() {
        // Bộ lọc chỉ trả 2 dòng, nhưng hạng tính trên toàn kho 4 sản phẩm
        when(catalogRepository.search(eq("Nhẫn"), isNull(), any(Sort.class)))
                .thenReturn(List.of(item(2, "111", "80.00"), item(4, "222", "70.00")));
        when(catalogRepository.findAllScoresDesc()).thenReturn(List.of(
                new BigDecimal("90.00"), new BigDecimal("80.0"), new BigDecimal("80.00"), new BigDecimal("70.00")));
        when(productRepository.findReferencesByUserId(USER_ID)).thenReturn(List.of(new Ref("222", 55L)));

        CatalogListResponse res = service.list(USER_ID, "Nhẫn", "  ", null);

        assertThat(res.catalogSize()).isEqualTo(4);
        assertThat(res.usdVndRate()).isEqualByComparingTo("26050");
        assertThat(res.rateDate()).isEqualTo(LocalDate.of(2026, 10, 22));
        CatalogItemResponse first = res.items().get(0);
        assertThat(first.catalogRank()).isEqualTo(2);
        assertThat(first.adoptedProductId()).isNull();
        assertThat(first.suggestedPrice()).isEqualTo(new BigDecimal("2250000"));
        assertThat(first.sourceCost()).isEqualTo(new BigDecimal("156000"));
        assertThat(first.imageUrl()).isEqualTo("https://cf.cjdropshipping.com/111.jpg");
        // Hai sản phẩm 80 cùng hạng 2 nên sản phẩm 70 hạng 4 (1, 2, 2, 4)
        assertThat(res.items().get(1).catalogRank()).isEqualTo(4);
        assertThat(res.items().get(1).adoptedProductId()).isEqualTo(55L);
        // Truy vấn sản phẩm đã chọn luôn lọc theo người đang đăng nhập (không lộ của người khác)
        verify(productRepository).findReferencesByUserId(USER_ID);
    }

    @Test
    void list_defaultSortIsScoreDesc_thenIdAsc_andQueryIsEscaped() {
        when(catalogRepository.findAllScoresDesc()).thenReturn(List.of());

        service.list(USER_ID, null, " 50%_off! ", null);

        ArgumentCaptor<String> pattern = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Sort> sort = ArgumentCaptor.forClass(Sort.class);
        verify(catalogRepository).search(isNull(), pattern.capture(), sort.capture());
        assertThat(pattern.getValue()).isEqualTo("%50!%!_off!!%");
        assertThat(sort.getValue()).isEqualTo(Sort.by(Sort.Direction.DESC, "overallScore")
                .and(Sort.by(Sort.Direction.ASC, "id")));
    }

    @Test
    void toSort_priceAndName_ascWithIdTieBreak_otherValue400() {
        assertThat(CatalogService.toSort("price")).isEqualTo(Sort.by(Sort.Direction.ASC, "suggestedPriceUsd")
                .and(Sort.by(Sort.Direction.ASC, "id")));
        assertThat(CatalogService.toSort("name")).isEqualTo(Sort.by(Sort.Direction.ASC, "name")
                .and(Sort.by(Sort.Direction.ASC, "id")));
        assertThatThrownBy(() -> CatalogService.toSort("popular"))
                .extracting("errorCode").isEqualTo(ErrorCode.VALIDATION_ERROR);
    }

    private static CatalogProduct vietnamese(long id, String pid, String nameVi, String descriptionVi) {
        return CatalogProduct.builder().id(id).referenceId(pid).name("Ring " + id).nameVi(nameVi)
                .description("Desc " + id).descriptionVi(descriptionVi).category("Nhẫn")
                .sourceCostUsd(new BigDecimal("5.99")).suggestedPriceUsd(new BigDecimal("86.38")).listedNum(2)
                .overallScore(new BigDecimal("40.00")).competitivenessScore(new BigDecimal("50.00")).build();
    }

    /** V2.11 dòng 4: q tiếng Việt đi qua cùng pattern đã thoát; câu truy vấn so cả name và name_vi; trả nameVi. */
    @Test
    void list_qVietnamese_matchesNameVi_andReturnsVietnameseFields() throws NoSuchMethodException {
        when(catalogRepository.findAllScoresDesc()).thenReturn(List.of(new BigDecimal("40.00")));
        when(catalogRepository.search(isNull(), eq("%nhẫn bạc%"), any(Sort.class)))
                .thenReturn(List.of(vietnamese(5, "555", "Nhẫn bạc đính đá", "Mô tả tiếng Việt")));

        CatalogListResponse res = service.list(USER_ID, null, " nhẫn bạc ", null);

        CatalogItemResponse it = res.items().get(0);
        assertThat(it.name()).isEqualTo("Ring 5");
        assertThat(it.nameVi()).isEqualTo("Nhẫn bạc đính đá");
        assertThat(it.descriptionVi()).isEqualTo("Mô tả tiếng Việt");
        // Mock không chạy SQL: kiểm điều kiện LIKE của cả hai query có name_vi (thứ tự thật do Postman kiểm trên MySQL)
        for (String method : List.of("search", "searchOrderByDisplayName")) {
            String jpql = java.util.Arrays.stream(CatalogProductRepository.class.getMethods())
                    .filter(m -> m.getName().equals(method)).findFirst().orElseThrow()
                    .getAnnotation(org.springframework.data.jpa.repository.Query.class).value();
            assertThat(jpql).contains("c.name LIKE :pattern ESCAPE '!'", "c.nameVi LIKE :pattern ESCAPE '!'");
        }
    }

    /** V2.11 dòng 4: sort=name dùng query sắp theo COALESCE(name_vi, name), giữ nguyên thứ tự query trả về. */
    @Test
    void list_sortName_usesDisplayNameQuery() throws NoSuchMethodException {
        when(catalogRepository.findAllScoresDesc()).thenReturn(List.of(new BigDecimal("40.00"), new BigDecimal("40.00")));
        when(catalogRepository.searchOrderByDisplayName(eq("Nhẫn"), isNull())).thenReturn(List.of(
                vietnamese(2, "222", "Bông tai", null), vietnamese(1, "111", null, null)));

        CatalogListResponse res = service.list(USER_ID, "Nhẫn", null, "name");

        assertThat(res.items()).extracting(CatalogItemResponse::id).containsExactly(2L, 1L);
        verify(catalogRepository, never()).search(any(), any(), any());
        String jpql = CatalogProductRepository.class.getMethod("searchOrderByDisplayName", String.class, String.class)
                .getAnnotation(org.springframework.data.jpa.repository.Query.class).value();
        assertThat(jpql).contains("ORDER BY COALESCE(c.nameVi, c.name) ASC, c.id ASC");
    }

    /** V2.11 dòng 4: #50 trả nameVi, descriptionVi; chưa có thì null. */
    @Test
    void detail_returnsVietnameseFields_orNull() {
        when(catalogRepository.findById(5L)).thenReturn(Optional.of(vietnamese(5, "555", "Nhẫn bạc", "Mô tả Việt")));
        when(catalogRepository.findById(6L)).thenReturn(Optional.of(vietnamese(6, "666", null, null)));

        CatalogDetailResponse vi = service.detail(USER_ID, 5L);
        CatalogDetailResponse none = service.detail(USER_ID, 6L);

        assertThat(vi.nameVi()).isEqualTo("Nhẫn bạc");
        assertThat(vi.descriptionVi()).isEqualTo("Mô tả Việt");
        assertThat(vi.description()).isEqualTo("Desc 5");
        assertThat(none.nameVi()).isNull();
        assertThat(none.descriptionVi()).isNull();
    }

    /** V2.11 dòng 5: #51 lấy tên, mô tả tiếng Việt nếu có; thiếu thứ nào thì lùi về bản gốc của thứ đó. */
    @Test
    void adopt_usesVietnameseNameAndDescription_fallsBackPerField() {
        when(catalogRepository.findById(5L)).thenReturn(Optional.of(vietnamese(5, "555", "Nhẫn bạc", "Mô tả Việt")));
        when(catalogRepository.findById(6L)).thenReturn(Optional.of(vietnamese(6, "666", "Nhẫn vàng", null)));
        when(catalogRepository.findById(7L)).thenReturn(Optional.of(vietnamese(7, "777", null, null)));
        when(productRepository.saveAndFlush(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
        when(supplierRepository.findByName("CJ Dropshipping"))
                .thenReturn(Optional.of(Supplier.builder().id(1L).name("CJ Dropshipping").build()));

        service.adopt(USER_ID, 5L, null);
        service.adopt(USER_ID, 6L, null);
        service.adopt(USER_ID, 7L, null);

        ArgumentCaptor<Product> saved = ArgumentCaptor.forClass(Product.class);
        verify(productRepository, org.mockito.Mockito.times(3)).saveAndFlush(saved.capture());
        assertThat(saved.getAllValues()).extracting(Product::getName)
                .containsExactly("Nhẫn bạc", "Nhẫn vàng", "Ring 7");
        assertThat(saved.getAllValues()).extracting(Product::getDescription)
                .containsExactly("Mô tả Việt", "Desc 6", "Desc 7");
        assertThat(saved.getAllValues()).extracting(Product::getReferenceId).containsExactly("555", "666", "777");
    }

    @Test
    void detail_rankAndAdopted_andDescription() {
        CatalogProduct c = item(3, "333", "61.25");
        when(catalogRepository.findById(3L)).thenReturn(Optional.of(c));
        when(catalogRepository.countByOverallScoreGreaterThan(new BigDecimal("61.25"))).thenReturn(3L);
        when(productRepository.findByUserIdAndReferenceId(USER_ID, "333"))
                .thenReturn(Optional.of(Product.builder().id(91L).build()));

        CatalogDetailResponse res = service.detail(USER_ID, 3L);

        assertThat(res.catalogRank()).isEqualTo(4);
        assertThat(res.adoptedProductId()).isEqualTo(91L);
        assertThat(res.description()).isEqualTo("Mô tả 3");
        assertThat(res.rateDate()).isEqualTo(LocalDate.of(2026, 10, 22));
    }

    @Test
    void detail_notFound_404() {
        when(catalogRepository.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.detail(USER_ID, 99L))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }

    /** V2.6: CJ dùng chung do SupplierSeeder tạo sẵn; #51 chỉ tìm theo tên, không tạo theo userId. */
    @Test
    void adopt_noBody_usesSuggestedPrice_linksSharedCjSupplier_andSource_withoutCost() {
        Supplier sharedCj = Supplier.builder().id(1L).name("CJ Dropshipping").active(true).build();
        when(catalogRepository.findById(3L)).thenReturn(Optional.of(item(3, "333", "61.25")));
        when(productRepository.saveAndFlush(any(Product.class))).thenAnswer(inv -> {
            Product p = inv.getArgument(0);
            p.setId(100L);
            return p;
        });
        when(supplierRepository.findByName("CJ Dropshipping")).thenReturn(Optional.of(sharedCj));

        ProductResponse res = service.adopt(USER_ID, 3L, null);

        assertThat(res.id()).isEqualTo(100L);
        assertThat(res.price()).isEqualTo(new BigDecimal("2250000"));
        assertThat(res.cost()).isNull();
        assertThat(res.referenceId()).isEqualTo("333");
        assertThat(res.category()).isEqualTo("Nhẫn");
        verify(supplierRepository, never()).save(any());
        verify(supplierRepository, never()).saveAndFlush(any());

        ArgumentCaptor<ProductSupplier> source = ArgumentCaptor.forClass(ProductSupplier.class);
        verify(productSupplierRepository).save(source.capture());
        assertThat(source.getValue().getSourcePrice()).isEqualTo(new BigDecimal("156000"));
        assertThat(source.getValue().getProduct().getId()).isEqualTo(100L);
        assertThat(source.getValue().getSupplier()).isSameAs(sharedCj);
    }

    @Test
    void adopt_twoSellers_linkToSameSharedCjSupplier() {
        Supplier sharedCj = Supplier.builder().id(1L).name("CJ Dropshipping").active(true).build();
        long otherUser = 8L;
        when(userRepository.getReferenceById(otherUser)).thenReturn(User.builder().id(otherUser).build());
        when(catalogRepository.findById(3L)).thenReturn(Optional.of(item(3, "333", "61.25")));
        when(productRepository.saveAndFlush(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
        when(supplierRepository.findByName("CJ Dropshipping")).thenReturn(Optional.of(sharedCj));

        service.adopt(USER_ID, 3L, null);
        service.adopt(otherUser, 3L, new AdoptCatalogRequest(new BigDecimal("450000")));

        ArgumentCaptor<ProductSupplier> sources = ArgumentCaptor.forClass(ProductSupplier.class);
        verify(productSupplierRepository, org.mockito.Mockito.times(2)).save(sources.capture());
        assertThat(sources.getAllValues()).extracting(ProductSupplier::getSupplier).containsOnly(sharedCj);
        assertThat(sources.getAllValues()).extracting(ps -> ps.getProduct().getUser().getId())
                .containsExactly(USER_ID, otherUser);
        verify(supplierRepository, never()).saveAndFlush(any());
    }

    @Test
    void adopt_cjMissing_createsSharedCjOnce_withoutUser() {
        when(catalogRepository.findById(3L)).thenReturn(Optional.of(item(3, "333", "61.25")));
        when(productRepository.saveAndFlush(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
        when(supplierRepository.findByName("CJ Dropshipping")).thenReturn(Optional.empty());
        when(supplierRepository.saveAndFlush(any(Supplier.class))).thenAnswer(inv -> inv.getArgument(0));

        service.adopt(USER_ID, 3L, null);

        ArgumentCaptor<Supplier> created = ArgumentCaptor.forClass(Supplier.class);
        verify(supplierRepository).saveAndFlush(created.capture());
        assertThat(created.getValue().getName()).isEqualTo("CJ Dropshipping");
        assertThat(created.getValue().getLink()).isEqualTo("https://cjdropshipping.com");
        assertThat(created.getValue().getActive()).isTrue();
    }

    @Test
    void adopt_alreadyAdopted_409_withoutSaving() {
        when(catalogRepository.findById(3L)).thenReturn(Optional.of(item(3, "333", "61.25")));
        when(productRepository.existsByUserIdAndReferenceId(USER_ID, "333")).thenReturn(true);

        assertThatThrownBy(() -> service.adopt(USER_ID, 3L, null))
                .extracting("errorCode", "message")
                .containsExactly(ErrorCode.CONFLICT, "Sản phẩm này đã có trong danh sách của bạn");
        verify(productRepository, never()).saveAndFlush(any());
        verify(productSupplierRepository, never()).save(any());
    }

    @Test
    void adopt_concurrentRequestHitsUnique_409_withoutCreatingSource() {
        when(catalogRepository.findById(3L)).thenReturn(Optional.of(item(3, "333", "61.25")));
        when(productRepository.saveAndFlush(any(Product.class)))
                .thenThrow(new DataIntegrityViolationException("uk_products_user_reference"));

        assertThatThrownBy(() -> service.adopt(USER_ID, 3L, null))
                .extracting("errorCode").isEqualTo(ErrorCode.CONFLICT);
        verify(supplierRepository, never()).save(any());
        verify(productSupplierRepository, never()).save(any());
    }

    @Test
    void adopt_notFound_404() {
        when(catalogRepository.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.adopt(USER_ID, 99L, null))
                .extracting("errorCode").isEqualTo(ErrorCode.NOT_FOUND);
    }
}
