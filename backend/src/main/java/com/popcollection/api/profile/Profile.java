package com.popcollection.api.profile;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Perfil público de uma conta (tabela public.profiles). O id é o mesmo da conta do Supabase Auth. */
@Entity
@Table(name = "profiles", schema = "public")
public class Profile {

    @Id
    private UUID id;

    @Column(nullable = false, columnDefinition = "text")
    private String username;

    @Column(name = "display_name", nullable = false, columnDefinition = "text")
    private String displayName;

    /** Foto de perfil, sempre em {@code <id>/perfil/...}. */
    @Column(name = "avatar_path", columnDefinition = "text")
    private String avatarPath;

    /** Até 5 grupos de K-pop favoritos. */
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "favorite_groups", nullable = false, columnDefinition = "text[]")
    private List<String> favoriteGroups = List.of();

    /** Quem vê o Binder no perfil: todos ou so_eu. */
    @Column(name = "binder_visibility", nullable = false, columnDefinition = "text")
    private String binderVisibility = "todos";

    @Column(name = "wishlist_visibility", nullable = false, columnDefinition = "text")
    private String wishlistVisibility = "todos";

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected Profile() {
    }

    public Profile(UUID id, OffsetDateTime agora) {
        this.id = id;
        this.createdAt = agora;
    }

    public UUID getId() { return id; }
    public String getUsername() { return username; }
    public String getDisplayName() { return displayName; }
    public String getAvatarPath() { return avatarPath; }
    public List<String> getFavoriteGroups() { return favoriteGroups; }
    public String getBinderVisibility() { return binderVisibility; }
    public String getWishlistVisibility() { return wishlistVisibility; }
    public OffsetDateTime getCreatedAt() { return createdAt; }

    void setUsername(String username) { this.username = username; }
    void setDisplayName(String displayName) { this.displayName = displayName; }
    void setAvatarPath(String avatarPath) { this.avatarPath = avatarPath; }
    void setFavoriteGroups(List<String> favoriteGroups) { this.favoriteGroups = favoriteGroups; }
    void setBinderVisibility(String binderVisibility) { this.binderVisibility = binderVisibility; }
    void setWishlistVisibility(String wishlistVisibility) { this.wishlistVisibility = wishlistVisibility; }
}
