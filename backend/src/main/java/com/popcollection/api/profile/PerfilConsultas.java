package com.popcollection.api.profile;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.popcollection.api.profile.PerfilRespostas.Aviso;
import com.popcollection.api.profile.PerfilRespostas.CardDoPerfil;
import com.popcollection.api.profile.PerfilRespostas.PastaDoPerfil;
import com.popcollection.api.profile.PerfilRespostas.PerfilPublico;
import com.popcollection.api.profile.PerfilRespostas.Pessoa;

/**
 * Consultas de perfis, seguidores e avisos, do ponto de vista de quem pergunta ({@code :eu}).
 * Quem visita só recebe foto, nome, grupo e pasta dos cards, e só da parte do perfil que está em "Todos".
 */
@Repository
public class PerfilConsultas {

    /** A parte do perfil (binder ou wishlist) está visível para quem pergunta. */
    private static final String VISIVEL = "(p.id = :eu or p.%s_visibility = 'todos')";

    private static final String PESSOA = """
            p.id, p.username, p.display_name, p.avatar_path, p.favorite_groups,
            exists (select 1 from public.follows m where m.follower_id = :eu and m.following_id = p.id) as i_follow,
            p.id = :eu as is_me
            """;

    private final JdbcClient jdbc;

    public PerfilConsultas(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public long seguidores(UUID id) {
        return jdbc.sql("select count(*) from public.follows where following_id = ?").param(id).query(Long.class).single();
    }

    public long seguindo(UUID id) {
        return jdbc.sql("select count(*) from public.follows where follower_id = ?").param(id).query(Long.class).single();
    }

    public Optional<PerfilPublico> porUsername(UUID eu, String username) {
        String binder = VISIVEL.formatted("binder"), wishlist = VISIVEL.formatted("wishlist");
        return jdbc.sql("""
                select p.id, p.username, p.display_name, p.avatar_path, p.favorite_groups,
                       %1$s as binder_visible, %2$s as wishlist_visible,
                       case when %1$s then (select count(*) from public.cards c where c.user_id = p.id
                            and (c.kind = 'binder' or (c.kind = 'compra' and c.arrived and c.in_binder))) end as binder_count,
                       case when %2$s then (select count(*) from public.cards c where c.user_id = p.id
                            and c.kind = 'wishlist') end as wishlist_count,
                       (select count(*) from public.follows f where f.following_id = p.id) as followers,
                       (select count(*) from public.follows f where f.follower_id = p.id) as following,
                       exists (select 1 from public.follows f where f.follower_id = :eu and f.following_id = p.id) as i_follow,
                       exists (select 1 from public.follows f where f.follower_id = p.id and f.following_id = :eu) as follows_me,
                       p.id = :eu as is_me
                  from public.profiles p
                 where p.username = lower(btrim(:username, ' @'))
                """.formatted(binder, wishlist))
                .param("eu", eu).param("username", username)
                .query((rs, n) -> new PerfilPublico(uuid(rs, "id"), rs.getString("username"), rs.getString("display_name"),
                        rs.getString("avatar_path"), grupos(rs), rs.getBoolean("binder_visible"),
                        rs.getBoolean("wishlist_visible"), longOuNulo(rs, "binder_count"), longOuNulo(rs, "wishlist_count"),
                        rs.getLong("followers"), rs.getLong("following"), rs.getBoolean("i_follow"),
                        rs.getBoolean("follows_me"), rs.getBoolean("is_me")))
                .optional();
    }

    /** Cards do Binder (cards do Binder + compras que chegaram e estão no Binder) ou da Wishlist. */
    public List<CardDoPerfil> cards(UUID dono, String escopo, int pular, int limite) {
        String filtro = escopo.equals("binder")
                ? "(c.kind = 'binder' or (c.kind = 'compra' and c.arrived and c.in_binder))"
                : "c.kind = 'wishlist'";
        String ordem = escopo.equals("binder") ? "c.arrived_at" : "c.wished_at";
        return jdbc.sql("""
                select c.id, c.name, c.artist, c.image_path, c.folder_id
                  from public.cards c
                 where c.user_id = :dono and %s
                 order by coalesce(%s, c.created_at) desc, c.name, c.id
                 limit :limite offset :pular
                """.formatted(filtro, ordem))
                .param("dono", dono).param("limite", limite).param("pular", pular)
                .query((rs, n) -> new CardDoPerfil(uuid(rs, "id"), rs.getString("name"), rs.getString("artist"),
                        rs.getString("image_path"), uuid(rs, "folder_id")))
                .list();
    }

    public List<PastaDoPerfil> pastas(UUID dono, String escopo) {
        return jdbc.sql("""
                select f.id, f.name, f.cover_path, f.position
                  from public.folders f
                 where f.user_id = :dono and f.scope = :escopo
                 order by f.position, f.created_at
                """)
                .param("dono", dono).param("escopo", escopo)
                .query((rs, n) -> new PastaDoPerfil(uuid(rs, "id"), rs.getString("name"), rs.getString("cover_path"),
                        rs.getInt("position")))
                .list();
    }

    /** Pesquisa por @username, nome ou grupo favorito, sem diferença de acento ou maiúscula. */
    public List<Pessoa> pesquisar(UUID eu, String busca, int pular, int limite) {
        return jdbc.sql("""
                with q as (
                  select translate(lower(btrim(:busca, ' @')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') as t)
                select %s
                  from public.profiles p, q
                 where char_length(q.t) >= 2
                   and (p.username like '%%' || q.t || '%%'
                        or translate(lower(p.display_name), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') like '%%' || q.t || '%%'
                        or exists (select 1 from unnest(p.favorite_groups) g
                                    where translate(lower(g), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') like q.t || '%%'))
                 order by (p.username = q.t) desc, (p.username like q.t || '%%') desc, p.username
                 limit :limite offset :pular
                """.formatted(PESSOA))
                .param("eu", eu).param("busca", busca).param("limite", limite).param("pular", pular)
                .query(PESSOA_MAPPER)
                .list();
    }

    /** Seguidores (quem segue o perfil) ou seguindo (quem o perfil segue), mais recentes primeiro. */
    public List<Pessoa> lista(UUID eu, UUID perfil, boolean seguidores) {
        String quem = seguidores ? "f.follower_id" : "f.following_id";
        String de = seguidores ? "f.following_id" : "f.follower_id";
        return jdbc.sql("""
                select %s
                  from public.follows f
                  join public.profiles p on p.id = %s
                 where %s = :perfil
                 order by f.created_at desc
                 limit 500
                """.formatted(PESSOA, quem, de))
                .param("eu", eu).param("perfil", perfil)
                .query(PESSOA_MAPPER)
                .list();
    }

    public List<Aviso> avisos(UUID eu) {
        return jdbc.sql("""
                select n.id as aviso_id, n.type, n.created_at, n.read_at, %s
                  from public.notifications n
                  join public.profiles p on p.id = n.actor_id
                 where n.user_id = :eu
                 order by n.created_at desc
                 limit 50
                """.formatted(PESSOA))
                .param("eu", eu)
                .query((rs, n) -> new Aviso(uuid(rs, "aviso_id"), rs.getString("type"), instante(rs, "created_at"),
                        instante(rs, "read_at"), PESSOA_MAPPER.mapRow(rs, n)))
                .list();
    }

    public int marcarAvisosComoLidos(UUID eu) {
        return jdbc.sql("update public.notifications set read_at = now() where user_id = ? and read_at is null")
                .param(eu).update();
    }

    /** Seguir: repetir não dá erro. O aviso para a outra pessoa é criado pelo próprio banco (trigger). */
    public void seguir(UUID eu, UUID perfil) {
        jdbc.sql("insert into public.follows (follower_id, following_id) values (?, ?) on conflict do nothing")
                .params(eu, perfil).update();
    }

    public void deixarDeSeguir(UUID eu, UUID perfil) {
        jdbc.sql("delete from public.follows where follower_id = ? and following_id = ?").params(eu, perfil).update();
    }

    private static final RowMapper<Pessoa> PESSOA_MAPPER = (rs, n) -> new Pessoa(uuid(rs, "id"), rs.getString("username"),
            rs.getString("display_name"), rs.getString("avatar_path"), grupos(rs), rs.getBoolean("i_follow"),
            rs.getBoolean("is_me"));

    private static UUID uuid(ResultSet rs, String coluna) throws SQLException {
        return rs.getObject(coluna, UUID.class);
    }

    private static Long longOuNulo(ResultSet rs, String coluna) throws SQLException {
        long v = rs.getLong(coluna);
        return rs.wasNull() ? null : v;
    }

    private static OffsetDateTime instante(ResultSet rs, String coluna) throws SQLException {
        OffsetDateTime t = rs.getObject(coluna, OffsetDateTime.class);
        return t == null ? null : t.withOffsetSameInstant(ZoneOffset.UTC);
    }

    private static List<String> grupos(ResultSet rs) throws SQLException {
        Array a = rs.getArray("favorite_groups");
        return a == null ? List.of() : Arrays.asList((String[]) a.getArray());
    }
}
