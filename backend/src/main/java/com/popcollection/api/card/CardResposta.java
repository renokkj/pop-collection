package com.popcollection.api.card;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

/**
 * Card como o site recebe: os mesmos nomes de campo da tabela (snake_case), para o site
 * continuar usando o card do mesmo jeito que usava quando lia direto do Supabase.
 * Datas e horas vão sempre em UTC.
 */
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public record CardResposta(
        UUID id, UUID userId, String name, String seller, String artist, String kind,
        BigDecimal price, BigDecimal shipping, BigDecimal shippingToGom, BigDecimal importTax,
        boolean paidPrice, boolean paidShipping, boolean paidShippingToGom, boolean paidTax,
        String purchaseType, String origin, boolean arrived, OffsetDateTime arrivedAt, boolean gift,
        UUID groupId, UUID folderId, String imagePath, boolean inBinder,
        LocalDate purchasedOn, LocalDate expectedOn, OffsetDateTime wishedAt, OffsetDateTime createdAt) {

    public static CardResposta de(Card c) {
        return new CardResposta(c.getId(), c.getUserId(), c.getName(), c.getSeller(), c.getArtist(), c.getKind(),
                c.getPrice(), c.getShipping(), c.getShippingToGom(), c.getImportTax(),
                c.isPaidPrice(), c.isPaidShipping(), c.isPaidShippingToGom(), c.isPaidTax(),
                c.getPurchaseType(), c.getOrigin(), c.isArrived(), utc(c.getArrivedAt()), c.isGift(),
                c.getGroupId(), c.getFolderId(), c.getImagePath(), c.isInBinder(),
                c.getPurchasedOn(), c.getExpectedOn(), utc(c.getWishedAt()), utc(c.getCreatedAt()));
    }

    static OffsetDateTime utc(OffsetDateTime t) {
        return t == null ? null : t.withOffsetSameInstant(ZoneOffset.UTC);
    }
}
