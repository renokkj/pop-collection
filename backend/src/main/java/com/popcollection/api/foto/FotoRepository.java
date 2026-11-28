package com.popcollection.api.foto;

import java.util.Collection;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Consultas sobre quem usa cada foto. As regras são as mesmas do photo_visible() do schema.sql. */
@Repository
public class FotoRepository {

    /**
     * Fotos que quem pergunta pode ver: as da própria pasta, qualquer foto de perfil, e as de cards
     * e capas de pasta do Binder ou da Wishlist de quem deixou aquela parte do perfil em "Todos".
     */
    private static final String VISIVEIS = """
            select x.path
              from unnest(cast(array[:paths] as text[])) as x(path)
             where split_part(x.path, '/', 1) = :eu
                or exists (select 1 from public.profiles p where p.avatar_path = x.path)
                or exists (select 1 from public.cards c join public.profiles p on p.id = c.user_id
                            where c.image_path = x.path
                              and (((c.kind = 'binder' or (c.kind = 'compra' and c.arrived and c.in_binder))
                                    and p.binder_visibility = 'todos')
                                   or (c.kind = 'wishlist' and p.wishlist_visibility = 'todos')))
                or exists (select 1 from public.folders f join public.profiles p on p.id = f.user_id
                            where f.cover_path = x.path
                              and ((f.scope = 'binder' and p.binder_visibility = 'todos')
                                   or (f.scope = 'wishlist' and p.wishlist_visibility = 'todos')))
            """;

    /** Fotos que ainda aparecem em algum card, capa de pasta ou perfil (essas não podem ser apagadas). */
    private static final String EM_USO = """
            select x.path
              from unnest(cast(array[:paths] as text[])) as x(path)
             where exists (select 1 from public.cards c where c.image_path = x.path)
                or exists (select 1 from public.folders f where f.cover_path = x.path)
                or exists (select 1 from public.profiles p where p.avatar_path = x.path)
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public FotoRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Set<String> visiveis(UUID eu, Collection<String> paths) {
        return consulta(VISIVEIS, Map.of("eu", eu.toString(), "paths", paths));
    }

    public Set<String> emUso(Collection<String> paths) {
        return consulta(EM_USO, Map.of("paths", paths));
    }

    private Set<String> consulta(String sql, Map<String, ?> params) {
        if (((Collection<?>) params.get("paths")).isEmpty()) {
            return Set.of();
        }
        return new HashSet<>(jdbc.queryForList(sql, params, String.class));
    }
}
