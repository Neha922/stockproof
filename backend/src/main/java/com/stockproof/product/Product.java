package com.stockproof.product;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "products")
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "business_id", nullable = false)
    private UUID businessId;

    private String name;
    private String sku;
    private BigDecimal price;

    @Column(name = "min_stock")
    private int minStock;

    @Column(insertable = false, updatable = false)
    private int quantity;

    @Column(name = "created_at")
    private Instant createdAt = Instant.now();

    protected Product() {}

    public Product(UUID businessId, String name, String sku, BigDecimal price, int minStock) {
        this.businessId = businessId;
        this.name = name;
        this.sku = sku;
        this.price = price;
        this.minStock = minStock;
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getSku() { return sku; }
    public BigDecimal getPrice() { return price; }
    public int getMinStock() { return minStock; }
    public int getQuantity() { return quantity; }
    public Instant getCreatedAt() { return createdAt; }
}