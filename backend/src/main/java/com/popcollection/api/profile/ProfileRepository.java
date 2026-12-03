package com.popcollection.api.profile;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ProfileRepository extends JpaRepository<Profile, UUID> {

    /** O banco não deixa repetir o @username, sem diferença de maiúscula (índice em lower(username)). */
    @Query("select count(p) > 0 from Profile p where lower(p.username) = lower(?1) and p.id <> ?2")
    boolean usernameEmUso(String username, UUID exceto);

    /** Id da conta dona do @username (sem diferença de maiúscula), para entrar pelo nome de usuário. */
    @Query("select p.id from Profile p where lower(p.username) = lower(?1)")
    Optional<UUID> idDoUsername(String username);
}
