package com.stockproof.purchasing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/purchase-orders")
public class PurchaseOrderController {
    private final JdbcClient db;

    public PurchaseOrderController(JdbcClient db) {
        this.db = db;
    }

    record Order(UUID id, String poNumber, String supplierName, String status,
                 BigDecimal total, String items) {}

    record Line(
            @NotNull UUID productId,
            @NotNull @Min(1) @Max(100000) Integer quantity,
            @NotNull @PositiveOrZero @Digits(integer = 6, fraction = 2) BigDecimal unitPrice) {}

    record NewOrder(@NotNull UUID supplierId, @NotEmpty @Size(max = 50) List<@Valid Line> lines) {}

    private UUID businessId(Jwt jwt) {
        return UUID.fromString(jwt.getClaimAsString("businessId"));
    }

    @GetMapping
    public List<Order> list(@AuthenticationPrincipal Jwt jwt) {
        return db.sql("""
                SELECT o.id, o.po_number, s.name AS supplier_name, o.status, o.total,
                       string_agg(p.name || ' x ' || i.quantity, ', ') AS items
                FROM purchase_orders o
                JOIN suppliers s ON s.id = o.supplier_id
                JOIN purchase_order_items i ON i.po_id = o.id
                JOIN products p ON p.id = i.product_id
                WHERE o.business_id = ?
                GROUP BY o.id, s.name
                ORDER BY o.created_at DESC
                """)
                .params(businessId(jwt))
                .query(Order.class)
                .list();
    }

    // The order and all its items are saved together, or not at all
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public void create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NewOrder o) {
        UUID business = businessId(jwt);
        requireOwned("SELECT count(*) FROM suppliers WHERE id = ? AND business_id = ?",
                o.supplierId(), business);

        BigDecimal total = o.lines().stream()
                .map(l -> l.unitPrice().multiply(BigDecimal.valueOf(l.quantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        UUID id = UUID.randomUUID();
        String number = "PO-" + id.toString().substring(0, 8).toUpperCase();

        db.sql("INSERT INTO purchase_orders (id, business_id, supplier_id, po_number, total) VALUES (?, ?, ?, ?, ?)")
          .params(id, business, o.supplierId(), number, total).update();

        for (Line line : o.lines()) {
            requireOwned("SELECT count(*) FROM products WHERE id = ? AND business_id = ?",
                    line.productId(), business);
            try {
                db.sql("INSERT INTO purchase_order_items (po_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)")
                  .params(id, line.productId(), line.quantity(), line.unitPrice()).update();
            } catch (DuplicateKeyException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A product is listed twice");
            }
        }
    }

    private void requireOwned(String sql, UUID id, UUID business) {
        if (db.sql(sql).params(id, business).query(Integer.class).single() == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Supplier or product not found");
        }
    }
}