package com.popcollection.api.foto;

import java.util.Set;
import java.util.UUID;

/**
 * Fotos que deixaram de ser usadas por um card ou por uma pasta (card apagado, foto trocada, capa trocada).
 * Depois que o banco confirma a mudança, o {@link FotoService} apaga do Storage as que ninguém mais usa.
 */
public record FotosSoltas(UUID dono, Set<String> paths) {
}
