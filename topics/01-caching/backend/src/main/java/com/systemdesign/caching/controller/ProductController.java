package com.systemdesign.caching.controller;

import com.systemdesign.caching.dto.ApiTraceResponse;
import com.systemdesign.caching.dto.CreateProductRequest;
import com.systemdesign.caching.dto.ProductDto;
import com.systemdesign.caching.dto.UpdateProductRequest;
import com.systemdesign.caching.model.CacheStatus;
import com.systemdesign.caching.service.CachingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/products")
public class ProductController {

    private final CachingService cachingService;

    public ProductController(CachingService cachingService) {
        this.cachingService = cachingService;
    }

    @GetMapping
    public ResponseEntity<ApiTraceResponse<List<ProductDto>>> list(
            @RequestParam(defaultValue = "false") boolean bypassCache) {
        return ResponseEntity.ok(cachingService.getAllProducts(bypassCache));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiTraceResponse<ProductDto>> getById(
            @PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean bypassCache) {
        ApiTraceResponse<ProductDto> response = cachingService.getProductById(id, bypassCache);
        if (response.data() == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(response);
        }
        return ResponseEntity.ok(response);
    }

    @PostMapping
    public ResponseEntity<ApiTraceResponse<ProductDto>> create(
            @Valid @RequestBody CreateProductRequest request) {
        ApiTraceResponse<ProductDto> response = cachingService.createProduct(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiTraceResponse<ProductDto>> update(
            @PathVariable Long id,
            @Valid @RequestBody UpdateProductRequest request) {
        ApiTraceResponse<ProductDto> response = cachingService.updateProduct(id, request);
        if (response.data() == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(response);
        }
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiTraceResponse<Void>> delete(@PathVariable Long id) {
        ApiTraceResponse<Void> response = cachingService.deleteProduct(id);
        if (response.trace().cacheStatus() == CacheStatus.MISS) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(response);
        }
        return ResponseEntity.ok(response);
    }
}
