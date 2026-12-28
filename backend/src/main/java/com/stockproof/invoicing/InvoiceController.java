package com.stockproof.invoicing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/invoices")
public class InvoiceController {
    private final JdbcClient db;

    public InvoiceController(JdbcClient db) {
        this.db = db;
    }

    record Invoice(UUID id, String invoiceNumber, String poNumber, BigDecimal total,
                   String status, String issues, String note, String resolvedBy) {}

    record PoItem(UUID id, String name, BigDecimal unitPrice, int accepted, int billed) {}

    record Line(@NotNull UUID itemId,
                @NotNull @Min(0) @Max(100000) Integer quantity,
                @NotNull @PositiveOrZero @Digits(integer = 6, fraction = 2) BigDecimal unitPrice) {}

    record NewInvoice(@NotNull UUID poId,
                      @NotBlank @Size(max = 50) String invoiceNumber,
                      @NotNull @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal total,
                      @NotEmpty @Size(max = 50) List<@Valid Line> lines) {}

    record Decision(@NotNull @Pattern(regexp = "APPROVED|REJECTED") String status,
                    @NotBlank @Size(max = 300) String note) {}

    private UUID businessId(Jwt jwt) {
        return UUID.fromString(jwt.getClaimAsString("businessId"));
    }

    @GetMapping
    public List<Invoice> list(@AuthenticationPrincipal Jwt jwt) {
        return db.sql("""
                SELECT v.id, v.invoice_number, o.po_number, v.total, v.status, v.issues,
                       v.resolution_note AS note, v.resolved_by
                FROM invoices v JOIN purchase_orders o ON o.id = v.po_id
                WHERE v.business_id = ? ORDER BY v.created_at DESC
                """)
                .params(businessId(jwt)).query(Invoice.class).list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public void create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NewInvoice n) {
        UUID business = businessId(jwt);
        // Lock the order so two invoices cannot be matched at the same time
        var supplier = db.sql("SELECT supplier_id FROM purchase_orders WHERE id = ? AND business_id = ? FOR UPDATE")
                .params(n.poId(), business).query(UUID.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        String number = n.invoiceNumber().trim().toUpperCase(Locale.ROOT);
        if (count("SELECT count(*) FROM invoices WHERE business_id = ? AND supplier_id = ? AND invoice_number = ?",
                business, supplier, number) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Duplicate invoice number");
        }

        List<PoItem> items = db.sql("""
                SELECT i.id, p.name, i.unit_price,
                  (SELECT COALESCE(SUM(accepted_qty), 0) FROM goods_receipt_items WHERE po_item_id = i.id)::int AS accepted,
                  (SELECT COALESCE(SUM(t.quantity), 0) FROM invoice_items t JOIN invoices v ON v.id = t.invoice_id
                    WHERE t.po_item_id = i.id AND v.status <> 'REJECTED')::int AS billed
                FROM purchase_order_items i JOIN products p ON p.id = i.product_id
                WHERE i.po_id = ?
                """)
                .params(n.poId()).query(PoItem.class).list();

        Map<UUID, Line> lines = new HashMap<>();
        n.lines().forEach(l -> lines.put(l.itemId(), l));
        Set<UUID> known = new HashSet<>();
        items.forEach(i -> known.add(i.id()));
        if (!known.containsAll(lines.keySet()) || lines.values().stream().allMatch(l -> l.quantity() == 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid invoice lines");
        }

        // Three-way match: order price, received quantity, billed quantity
        List<String> issues = new ArrayList<>();
        BigDecimal sum = BigDecimal.ZERO;
        for (PoItem item : items) {
            Line line = lines.get(item.id());
            if (line == null || line.quantity() == 0) {
                if (item.accepted() > item.billed()) issues.add(item.name() + ": received but not billed");
                continue;
            }
            sum = sum.add(line.unitPrice().multiply(BigDecimal.valueOf(line.quantity())));
            if (item.billed() + line.quantity() > item.accepted()) {
                issues.add(item.name() + ": billed " + (item.billed() + line.quantity())
                        + " but received " + item.accepted());
            }
            if (line.unitPrice().compareTo(item.unitPrice()) != 0) {
                issues.add(item.name() + ": price " + line.unitPrice() + " but ordered at " + item.unitPrice());
            }
        }
        if (sum.compareTo(n.total()) != 0) {
            issues.add("Invoice total " + n.total() + " but lines add up to " + sum);
        }
        if (count("SELECT count(*) FROM invoices WHERE business_id = ? AND supplier_id = ? AND total = ?",
                business, supplier, n.total()) > 0) {
            issues.add("Possible duplicate: same supplier and amount");
        }

        UUID id = UUID.randomUUID();
        db.sql("INSERT INTO invoices (id, business_id, supplier_id, po_id, invoice_number, total, status, issues) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .params(id, business, supplier, n.poId(), number, n.total(),
                  issues.isEmpty() ? "MATCHED" : "MISMATCHED", String.join("; ", issues))
          .update();
        for (Line l : lines.values()) {
            if (l.quantity() > 0) {
                db.sql("INSERT INTO invoice_items (invoice_id, po_item_id, quantity, unit_price) VALUES (?, ?, ?, ?)")
                  .params(id, l.itemId(), l.quantity(), l.unitPrice()).update();
            }
        }
    }

    // Only an admin (1) or manager (2) can resolve a mismatch
    @PostMapping("/{id}/decision")
    public void decide(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Decision d) {
        if (((Number) jwt.getClaim("roleId")).intValue() > 2) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        int updated = db.sql("UPDATE invoices SET status = ?, resolution_note = ?, resolved_by = ? WHERE id = ? AND business_id = ? AND status = 'MISMATCHED'")
                .params(d.status(), d.note(), jwt.getClaimAsString("email"), id, businessId(jwt))
                .update();
        if (updated == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "Nothing to resolve");
    }

    private int count(String sql, Object... params) {
        return db.sql(sql).params(params).query(Integer.class).single();
    }
}