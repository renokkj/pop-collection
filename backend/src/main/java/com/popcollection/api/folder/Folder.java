package com.popcollection.api.folder;

import java.time.OffsetDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Pasta do Binder ou da Wishlist (tabela public.folders). Apagar a pasta só deixa os cards sem pasta. */
@Entity
@Table(name = "folders", schema = "public")
public class Folder {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    /** binder ou wishlist. */
    @Column(nullable = false, columnDefinition = "text")
    private String scope = "binder";

    @Column(nullable = false, columnDefinition = "text")
    private String name;

    @Column(name = "cover_path", columnDefinition = "text")
    private String coverPath;

    @Column(nullable = false)
    private int position;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected Folder() {
    }

    public Folder(UUID userId, OffsetDateTime agora) {
        this.userId = userId;
        this.createdAt = agora;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getScope() { return scope; }
    public String getName() { return name; }
    public String getCoverPath() { return coverPath; }
    public int getPosition() { return position; }
    public OffsetDateTime getCreatedAt() { return createdAt; }

    void setScope(String scope) { this.scope = scope; }
    void setName(String name) { this.name = name; }
    void setCoverPath(String coverPath) { this.coverPath = coverPath; }
    void setPosition(int position) { this.position = position; }
}
