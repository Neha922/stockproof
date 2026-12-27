package com.stockproof.product;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("stock_movements")
public record StockMovement(
        @Id String id,
        String productId,
        int change,
        int quantityAfter,
        Instant createdAt,
        String changedBy) {}