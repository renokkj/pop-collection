package com.popcollection.api.folder;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

/** Pasta como o site recebe, com os nomes de campo da tabela. */
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public record PastaResposta(UUID id, UUID userId, String scope, String name, String coverPath, int position,
        OffsetDateTime createdAt) {

    public static PastaResposta de(Folder f) {
        return new PastaResposta(f.getId(), f.getUserId(), f.getScope(), f.getName(), f.getCoverPath(),
                f.getPosition(), f.getCreatedAt().withOffsetSameInstant(ZoneOffset.UTC));
    }
}
