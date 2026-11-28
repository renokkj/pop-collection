package com.popcollection.api.group;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CardGroupRepository extends JpaRepository<CardGroup, UUID> {

    List<CardGroup> findByUserId(UUID userId);

    /** Grupos da conta como o site mostra: mais recentes primeiro. */
    List<CardGroup> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<CardGroup> findByIdAndUserId(UUID id, UUID userId);

    boolean existsByIdAndUserId(UUID id, UUID userId);
}
