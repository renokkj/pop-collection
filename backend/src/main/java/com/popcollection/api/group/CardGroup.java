package com.popcollection.api.group;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Grupo de compra (tabela public.card_groups): vários cards do mesmo pedido.
 * Os fretes e a taxa ficam no grupo e contam uma vez só, não importa quantos cards ele tenha.
 */
@Entity
@Table(name = "card_groups", schema = "public")
public class CardGroup {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, columnDefinition = "text")
    private String name;

    @Column(name = "purchase_type", nullable = false, columnDefinition = "text")
    private String purchaseType = "individual";

    @Column(nullable = false, columnDefinition = "text")
    private String origin = "nacional";

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal shipping = BigDecimal.ZERO;

    @Column(name = "shipping_to_gom", nullable = false, precision = 10, scale = 2)
    private BigDecimal shippingToGom = BigDecimal.ZERO;

    @Column(name = "import_tax", nullable = false, precision = 10, scale = 2)
    private BigDecimal importTax = BigDecimal.ZERO;

    @Column(name = "paid_shipping", nullable = false)
    private boolean paidShipping;

    @Column(name = "paid_shipping_to_gom", nullable = false)
    private boolean paidShippingToGom;

    @Column(name = "paid_tax", nullable = false)
    private boolean paidTax;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected CardGroup() {
    }

    public CardGroup(UUID userId, OffsetDateTime agora) {
        this.userId = userId;
        this.createdAt = agora;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getName() { return name; }
    public String getPurchaseType() { return purchaseType; }
    public String getOrigin() { return origin; }
    public BigDecimal getShipping() { return shipping; }
    public BigDecimal getShippingToGom() { return shippingToGom; }
    public BigDecimal getImportTax() { return importTax; }
    public boolean isPaidShipping() { return paidShipping; }
    public boolean isPaidShippingToGom() { return paidShippingToGom; }
    public boolean isPaidTax() { return paidTax; }
    public OffsetDateTime getCreatedAt() { return createdAt; }

    void setName(String name) { this.name = name; }
    void setPurchaseType(String purchaseType) { this.purchaseType = purchaseType; }
    void setOrigin(String origin) { this.origin = origin; }
    void setShipping(BigDecimal shipping) { this.shipping = shipping; }
    void setShippingToGom(BigDecimal shippingToGom) { this.shippingToGom = shippingToGom; }
    void setImportTax(BigDecimal importTax) { this.importTax = importTax; }
    void setPaidShipping(boolean paidShipping) { this.paidShipping = paidShipping; }
    void setPaidShippingToGom(boolean paidShippingToGom) { this.paidShippingToGom = paidShippingToGom; }
    void setPaidTax(boolean paidTax) { this.paidTax = paidTax; }
}
