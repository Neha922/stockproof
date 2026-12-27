package com.stockproof.purchasing;

import com.stockproof.product.StockMovement;
import com.stockproof.product.StockMovementRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/purchase-orders/{poId}")
public class ReceiptController {
    private final JdbcClient db;
    private final StockMovementRepository history;

    public ReceiptController(JdbcClient db, StockMovementRepository history) {
        this.db = db;
        this.history = history;
    }

    record Item(UUID id, UUID productId, String name, int ordered, int received) {}

    record Line(@NotNull UUID itemId,
                @NotNull @Min(0) @Max(100000) Integer accepted,
                @NotNull @Min(0) @Max(100000) Integer rejected) {}

    record Receipt(@NotEmpty @Size(max = 50) List<@Valid Line> lines) {}

    @GetMapping("/items")
    public List<Item> items(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID poId) {
        requireOrder(jwt, poId);
        return findItems(poId);
    }

    @PostMapping("/receipts")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public void receive(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID poId,
                        @Valid @RequestBody Receipt receipt) {
        // Locks the order so the same goods cannot be received twice at once
        requireOrder(jwt, poId);
        UUID business = UUID.fromString(jwt.getClaimAsString("businessId"));
        String email = jwt.getClaimAsString("email");
        List<Item> items = findItems(poId);

        UUID receiptId = UUID.randomUUID();
        db.sql("INSERT INTO goods_receipts (id, po_id, received_by) VALUES (?, ?, ?)")
          .params(receiptId, poId, email).update();

        List<StockMovement> movements = new ArrayList<>();
        for (Line line : receipt.lines()) {
            Item item = items.stream().filter(i -> i.id().equals(line.itemId())).findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown item"));
            if (line.accepted() > item.ordered() - item.received()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "More than the pending quantity");
            }
            db.sql("INSERT INTO goods_receipt_items (receipt_id, po_item_id, accepted_qty, rejected_qty) VALUES (?, ?, ?, ?)")
              .params(receiptId, item.id(), line.accepted(), line.rejected()).update();

            if (line.accepted() > 0) {
                int balance = db.sql("UPDATE products SET quantity = quantity + ? WHERE id = ? AND business_id = ? RETURNING quantity")
                        .params(line.accepted(), item.productId(), business)
                        .query(Integer.class).single();
                movements.add(new StockMovement(null, item.productId().toString(),
                        line.accepted(), balance, Instant.now(), email));
            }
        }

        boolean complete = findItems(poId).stream().allMatch(i -> i.received() >= i.ordered());
        boolean any = findItems(poId).stream().anyMatch(i -> i.received() > 0);
        String status = complete ? "RECEIVED" : any ? "PARTIAL" : "ORDERED";
        db.sql("UPDATE purchase_orders SET status = ? WHERE id = ?").params(status, poId).update();

        // Write MongoDB history only after PostgreSQL has committed
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                history.saveAll(movements);
            }
        });
    }

    private void requireOrder(Jwt jwt, UUID poId) {
        UUID business = UUID.fromString(jwt.getClaimAsString("businessId"));
        boolean found = !db.sql("SELECT id FROM purchase_orders WHERE id = ? AND business_id = ? FOR UPDATE")
                .params(poId, business).query().listOfRows().isEmpty();
        if (!found) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found");
        }
    }

    private List<Item> findItems(UUID poId) {
        return db.sql("""
                SELECT i.id, i.product_id, p.name, i.quantity AS ordered,
                       COALESCE(SUM(r.accepted_qty), 0)::int AS received
                FROM purchase_order_items i
                JOIN products p ON p.id = i.product_id
                LEFT JOIN goods_receipt_items r ON r.po_item_id = i.id
                WHERE i.po_id = ?
                GROUP BY i.id, p.name
                """)
                .params(poId).query(Item.class).list();
    }
}