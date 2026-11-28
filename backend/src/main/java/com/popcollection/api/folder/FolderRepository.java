package com.popcollection.api.folder;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface FolderRepository extends JpaRepository<Folder, UUID> {

    /** Pastas da conta na ordem escolhida pela pessoa. */
    List<Folder> findByUserIdOrderByPositionAscCreatedAtAsc(UUID userId);

    List<Folder> findByUserIdAndScopeOrderByPositionAscCreatedAtAsc(UUID userId, String scope);

    Optional<Folder> findByIdAndUserId(UUID id, UUID userId);

    boolean existsByIdAndUserId(UUID id, UUID userId);
}
