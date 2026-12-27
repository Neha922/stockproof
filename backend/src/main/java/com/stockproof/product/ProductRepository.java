package com.stockproof.product;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface ProductRepository extends JpaRepository<Product, UUID> {
    List<Product> findByBusinessIdOrderByName(UUID businessId);

    Optional<Product> findByIdAndBusinessId(UUID id, UUID businessId);

    @Modifying
    @Transactional
    @Query("update Product p set p.quantity = p.quantity + :change "
         + "where p.id = :id and p.businessId = :businessId and p.quantity + :change >= 0")
    int changeStock(@Param("id") UUID id, @Param("businessId") UUID businessId,
                    @Param("change") int change);
}