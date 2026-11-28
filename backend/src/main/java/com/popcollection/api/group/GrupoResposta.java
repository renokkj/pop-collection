package com.popcollection.api.group;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

/** Grupo como o site recebe, com os nomes de campo da tabela. */
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public record GrupoResposta(
        UUID id, UUID userId, String name, String purchaseType, String origin,
        BigDecimal shipping, BigDecimal shippingToGom, BigDecimal importTax,
        boolean paidShipping, boolean paidShippingToGom, boolean paidTax, OffsetDateTime createdAt) {

    public static GrupoResposta de(CardGroup g) {
        return new GrupoResposta(g.getId(), g.getUserId(), g.getName(), g.getPurchaseType(), g.getOrigin(),
                g.getShipping(), g.getShippingToGom(), g.getImportTax(),
                g.isPaidShipping(), g.isPaidShippingToGom(), g.isPaidTax(),
                g.getCreatedAt().withOffsetSameInstant(ZoneOffset.UTC));
    }
}
