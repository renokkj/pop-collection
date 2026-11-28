package com.popcollection.api.card;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Photocard (tabela public.cards).
 *
 * <p>kind diz a modalidade: "compra" tem valores e entra no Financeiro; "binder" (card que a pessoa
 * já tem) e "wishlist" (card que ela quer) nunca têm valores nem grupo. A situação na tela
 * (Pagamento, Chegada, coleção) continua sendo calculada pelo site a partir destes campos.
 */
@Entity
@Table(name = "cards", schema = "public")
public class Card {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false, columnDefinition = "text")
    private String name;

    @Column(columnDefinition = "text")
    private String seller;

    /** Grupo de K-pop (aespa, TWICE...). */
    @Column(columnDefinition = "text")
    private String artist;

    @Column(nullable = false, columnDefinition = "text")
    private String kind = "compra";

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price = BigDecimal.ZERO;

    /** Frete da GOM até a pessoa. */
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal shipping = BigDecimal.ZERO;

    @Column(name = "shipping_to_gom", nullable = false, precision = 10, scale = 2)
    private BigDecimal shippingToGom = BigDecimal.ZERO;

    @Column(name = "import_tax", nullable = false, precision = 10, scale = 2)
    private BigDecimal importTax = BigDecimal.ZERO;

    @Column(name = "paid_price", nullable = false)
    private boolean paidPrice;

    @Column(name = "paid_shipping", nullable = false)
    private boolean paidShipping;

    @Column(name = "paid_shipping_to_gom", nullable = false)
    private boolean paidShippingToGom;

    @Column(name = "paid_tax", nullable = false)
    private boolean paidTax;

    @Column(name = "purchase_type", nullable = false, columnDefinition = "text")
    private String purchaseType = "individual";

    @Column(nullable = false, columnDefinition = "text")
    private String origin = "nacional";

    @Column(nullable = false)
    private boolean arrived;

    @Column(name = "arrived_at")
    private OffsetDateTime arrivedAt;

    @Column(nullable = false)
    private boolean gift;

    @Column(name = "group_id")
    private UUID groupId;

    @Column(name = "folder_id")
    private UUID folderId;

    @Column(name = "image_path", columnDefinition = "text")
    private String imagePath;

    /** false quando a pessoa tira a compra do Binder mas quer manter o registro. */
    @Column(name = "in_binder", nullable = false)
    private boolean inBinder = true;

    @Column(name = "purchased_on")
    private LocalDate purchasedOn;

    @Column(name = "expected_on")
    private LocalDate expectedOn;

    @Column(name = "wished_at")
    private OffsetDateTime wishedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected Card() {
    }

    /** Card novo com os mesmos valores padrão do banco. */
    public Card(UUID userId, OffsetDateTime agora, LocalDate hoje) {
        this.userId = userId;
        this.createdAt = agora;
        this.purchasedOn = hoje;
    }

    /** Binder e Wishlist não têm valores nem grupo: só compras entram no Financeiro. */
    public boolean temValores() {
        return price.signum() != 0 || shipping.signum() != 0 || shippingToGom.signum() != 0
                || importTax.signum() != 0 || groupId != null;
    }

    public boolean isCompra() {
        return "compra".equals(kind);
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getName() { return name; }
    public String getSeller() { return seller; }
    public String getArtist() { return artist; }
    public String getKind() { return kind; }
    public BigDecimal getPrice() { return price; }
    public BigDecimal getShipping() { return shipping; }
    public BigDecimal getShippingToGom() { return shippingToGom; }
    public BigDecimal getImportTax() { return importTax; }
    public boolean isPaidPrice() { return paidPrice; }
    public boolean isPaidShipping() { return paidShipping; }
    public boolean isPaidShippingToGom() { return paidShippingToGom; }
    public boolean isPaidTax() { return paidTax; }
    public String getPurchaseType() { return purchaseType; }
    public String getOrigin() { return origin; }
    public boolean isArrived() { return arrived; }
    public OffsetDateTime getArrivedAt() { return arrivedAt; }
    public boolean isGift() { return gift; }
    public UUID getGroupId() { return groupId; }
    public UUID getFolderId() { return folderId; }
    public String getImagePath() { return imagePath; }
    public boolean isInBinder() { return inBinder; }
    public LocalDate getPurchasedOn() { return purchasedOn; }
    public LocalDate getExpectedOn() { return expectedOn; }
    public OffsetDateTime getWishedAt() { return wishedAt; }
    public OffsetDateTime getCreatedAt() { return createdAt; }

    // gravados só pelos campos aceitos em CardCampos
    void setName(String name) { this.name = name; }
    void setSeller(String seller) { this.seller = seller; }
    void setArtist(String artist) { this.artist = artist; }
    void setKind(String kind) { this.kind = kind; }
    void setPrice(BigDecimal price) { this.price = price; }
    void setShipping(BigDecimal shipping) { this.shipping = shipping; }
    void setShippingToGom(BigDecimal shippingToGom) { this.shippingToGom = shippingToGom; }
    void setImportTax(BigDecimal importTax) { this.importTax = importTax; }
    void setPaidPrice(boolean paidPrice) { this.paidPrice = paidPrice; }
    void setPaidShipping(boolean paidShipping) { this.paidShipping = paidShipping; }
    void setPaidShippingToGom(boolean paidShippingToGom) { this.paidShippingToGom = paidShippingToGom; }
    void setPaidTax(boolean paidTax) { this.paidTax = paidTax; }
    void setPurchaseType(String purchaseType) { this.purchaseType = purchaseType; }
    void setOrigin(String origin) { this.origin = origin; }
    void setArrived(boolean arrived) { this.arrived = arrived; }
    void setArrivedAt(OffsetDateTime arrivedAt) { this.arrivedAt = arrivedAt; }
    void setGift(boolean gift) { this.gift = gift; }
    void setGroupId(UUID groupId) { this.groupId = groupId; }
    void setFolderId(UUID folderId) { this.folderId = folderId; }
    void setImagePath(String imagePath) { this.imagePath = imagePath; }
    void setInBinder(boolean inBinder) { this.inBinder = inBinder; }
    void setPurchasedOn(LocalDate purchasedOn) { this.purchasedOn = purchasedOn; }
    void setExpectedOn(LocalDate expectedOn) { this.expectedOn = expectedOn; }
    void setWishedAt(OffsetDateTime wishedAt) { this.wishedAt = wishedAt; }
}
