package com.popcollection.api.profile;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

/** O que a API devolve sobre perfis, seguidores e avisos, com os nomes de campo que o site já usa. */
public final class PerfilRespostas {

    private PerfilRespostas() {
    }

    /** O meu perfil, com tudo o que dá para editar e os contadores. */
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record MeuPerfil(UUID id, String username, String displayName, String avatarPath, List<String> favoriteGroups,
            String binderVisibility, String wishlistVisibility, long followers, long following) {

        static MeuPerfil de(Profile p, long followers, long following) {
            return new MeuPerfil(p.getId(), p.getUsername(), p.getDisplayName(), p.getAvatarPath(), p.getFavoriteGroups(),
                    p.getBinderVisibility(), p.getWishlistVisibility(), followers, following);
        }
    }

    /** Cabeçalho do perfil de alguém: o que pode ser visto e se vocês se seguem. Os contadores só vêm se visível. */
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record PerfilPublico(UUID id, String username, String displayName, String avatarPath, List<String> favoriteGroups,
            boolean binderVisible, boolean wishlistVisible, Long binderCount, Long wishlistCount, long followers,
            long following, boolean iFollow, boolean followsMe, boolean isMe) {
    }

    /** Card no perfil de alguém: só foto, nome, grupo e pasta (nada de valores, vendedor ou datas). */
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record CardDoPerfil(UUID id, String name, String artist, String imagePath, UUID folderId) {
    }

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record PastaDoPerfil(UUID id, String name, String coverPath, int position) {
    }

    /**
     * Binder ou Wishlist de um perfil; vem null quando a pessoa deixou em "Somente eu".
     * Traz todas as pastas e a primeira página de cards; com {@code temMais}, o resto vem de
     * {@code /api/perfis/{username}/cards}.
     */
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Parte(List<CardDoPerfil> cards, List<PastaDoPerfil> pastas, boolean temMais) {
    }

    /** Tudo o que a tela do perfil de alguém precisa, numa chamada só. */
    public record PerfilVisitado(PerfilPublico perfil, Parte binder, Parte wishlist) {
    }

    /** Uma pessoa numa lista (pesquisa, seguidores, seguindo, avisos). */
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Pessoa(UUID id, String username, String displayName, String avatarPath, List<String> favoriteGroups,
            boolean iFollow, boolean isMe) {
    }

    /** Aviso de "começou a seguir você", com quem seguiu. */
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Aviso(UUID id, String type, OffsetDateTime createdAt, OffsetDateTime readAt, Pessoa de) {
    }

    public record Disponivel(String username, boolean disponivel) {
    }
}
