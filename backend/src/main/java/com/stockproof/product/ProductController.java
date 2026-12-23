package com.stockproof.product;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/products")
public class ProductController {
    // Login banne tak demo business
    private static final UUID DEMO = UUID.fromString("00000000-0000-0000-0000-000000000001");

    private final ProductRepository repo;

    public ProductController(ProductRepository repo) {
        this.repo = repo;
    }

    record NewProduct(
            @NotBlank @Size(max = 150) String name,
            @NotBlank @Size(max = 50) String sku,
            @NotNull @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal price,
            @PositiveOrZero int minStock) {}

    record StockChange(@NotNull @Min(-100000) @Max(100000) Integer change) {}

    @GetMapping
    public List<Product> list() {
        return repo.findByBusinessIdOrderByName(DEMO);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Product add(@Valid @RequestBody NewProduct p) {
        try {
            return repo.saveAndFlush(
                    new Product(DEMO, p.name(), p.sku(), p.price(), p.minStock()));
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Yeh SKU pehle se hai");
        }
    }

    @PostMapping("/{id}/stock")
    public Product stock(@PathVariable UUID id, @Valid @RequestBody StockChange s) {
        if (repo.changeStock(id, DEMO, s.change()) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Stock kam hai ya product nahi mila");
        }
        return repo.findById(id).orElseThrow();
    }
}