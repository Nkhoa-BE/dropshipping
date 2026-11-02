package com.dropshipassistant.backend.controller;

import com.dropshipassistant.backend.dto.content.ContentGenerateRequest;
import com.dropshipassistant.backend.dto.content.ContentRequest;
import com.dropshipassistant.backend.dto.content.ContentResponse;
import com.dropshipassistant.backend.security.CurrentUser;
import com.dropshipassistant.backend.service.ContentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API #19–#24 (Contract A.11). Quyền USER do SecurityConfig áp cho /api/**.
 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ContentController {

    private final ContentService contentService;

    /** #19: body không bắt buộc (required = false); vắng body thì contentType = "generate". */
    @PostMapping("/products/{productId}/contents")
    public ResponseEntity<ContentResponse> generate(@PathVariable Long productId,
                                                    @Valid @RequestBody(required = false) ContentGenerateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(contentService.generate(CurrentUser.id(), productId, request));
    }

    /** #20: mới nhất trước. */
    @GetMapping("/products/{productId}/contents")
    public List<ContentResponse> findByProduct(@PathVariable Long productId) {
        return contentService.findByProduct(CurrentUser.id(), productId);
    }

    /** #21: READY/ARCHIVED tự về DRAFT. */
    @PutMapping("/contents/{id}")
    public ContentResponse update(@PathVariable Long id, @Valid @RequestBody ContentRequest request) {
        return contentService.update(CurrentUser.id(), id, request);
    }

    /** #22: DRAFT → READY. Trả 200 vì không tạo bản ghi mới. */
    @PostMapping("/contents/{id}/ready")
    public ContentResponse ready(@PathVariable Long id) {
        return contentService.ready(CurrentUser.id(), id);
    }

    /** #23: DRAFT, READY → ARCHIVED. */
    @PostMapping("/contents/{id}/archive")
    public ContentResponse archive(@PathVariable Long id) {
        return contentService.archive(CurrentUser.id(), id);
    }

    /** #24: ARCHIVED → DRAFT. */
    @PostMapping("/contents/{id}/restore")
    public ContentResponse restore(@PathVariable Long id) {
        return contentService.restore(CurrentUser.id(), id);
    }
}
