package com.stockproof.product;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/products")
public class ProductController {
    private final ProductRepository repo;
    private final StockMovementRepository history;

    public ProductController(ProductRepository repo, StockMovementRepository history) {
        this.repo = repo;
        this.history = history;
    }

    record NewProduct(
            @NotBlank @Size(max = 150) String name,
            @NotBlank @Size(max = 50) String sku,
            @NotNull @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal price,
            @PositiveOrZero int minStock) {}

    record StockChange(@NotNull @Min(-100000) @Max(100000) Integer change) {}

    private UUID businessId(Jwt jwt) {
        return UUID.fromString(jwt.getClaimAsString("businessId"));
    }

    @GetMapping
    public List<Product> list(@AuthenticationPrincipal Jwt jwt) {
        return repo.findByBusinessIdOrderByName(businessId(jwt));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Product add(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NewProduct p) {
        try {
            return repo.saveAndFlush(
                    new Product(businessId(jwt), p.name(), p.sku(), p.price(), p.minStock()));
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This SKU already exists");
        }
    }

    @PostMapping("/{id}/stock")
    public Product stock(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                         @Valid @RequestBody StockChange s) {
        if (repo.changeStock(id, businessId(jwt), s.change()) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Not enough stock or product not found");
        }
        Product product = repo.findById(id).orElseThrow();
        history.save(new StockMovement(null, id.toString(), s.change(),
                product.getQuantity(), Instant.now(), jwt.getClaimAsString("email")));
        return product;
    }

    @GetMapping("/{id}/history")
    public List<StockMovement> history(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        // Stops one business from reading another business's history
        repo.findByIdAndBusinessId(id, businessId(jwt))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return history.findByProductIdOrderByCreatedAtDesc(id.toString());
    }
}