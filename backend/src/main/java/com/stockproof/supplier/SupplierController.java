package com.stockproof.supplier;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/suppliers")
public class SupplierController {
    private final JdbcClient db;

    public SupplierController(JdbcClient db) {
        this.db = db;
    }

    record Supplier(UUID id, String name, String phone, String email) {}

    record NewSupplier(
            @NotBlank @Size(max = 150) String name,
            @Size(max = 20) String phone,
            @Email @Size(max = 255) String email) {}

    private UUID businessId(Jwt jwt) {
        return UUID.fromString(jwt.getClaimAsString("businessId"));
    }

    @GetMapping
    public List<Supplier> list(@AuthenticationPrincipal Jwt jwt) {
        return db.sql("SELECT id, name, phone, email FROM suppliers WHERE business_id = ? ORDER BY name")
                .params(businessId(jwt))
                .query(Supplier.class)
                .list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void add(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NewSupplier s) {
        try {
            db.sql("INSERT INTO suppliers (business_id, name, phone, email) VALUES (?, ?, ?, ?)")
              .params(businessId(jwt), s.name().trim(), s.phone(), s.email())
              .update();
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This supplier already exists");
        }
    }
}