package com.popcollection.api.card;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

/** Toda busca leva o dono junto: a API nunca lê nem altera card de outra pessoa. */
public interface CardRepository extends JpaRepository<Card, UUID> {

    /** Cards de uma conta numa modalidade (compra, binder ou wishlist). */
    List<Card> findByUserIdAndKind(UUID userId, String kind);

    /** Todos os cards da conta, como o site mostra: mais recentes primeiro, depois por nome. */
    List<Card> findByUserIdOrderByCreatedAtDescNameAsc(UUID userId);

    Optional<Card> findByIdAndUserId(UUID id, UUID userId);

    List<Card> findByUserIdAndIdIn(UUID userId, Collection<UUID> ids);

    List<Card> findByUserIdAndGroupId(UUID userId, UUID groupId);
}
