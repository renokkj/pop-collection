package com.popcollection.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.DriverManager;
import java.util.UUID;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/** A API conectada no banco como pop_api: o que ela consegue e o que ela NÃO consegue ver. */
@SpringBootTest
@AutoConfigureMockMvc
class BancoIntegracaoTest extends BancoDeTeste {

    static final UUID LUNA = UUID.fromString("11111111-1111-1111-1111-111111111111");
    static final UUID SEM_PERFIL = UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeAll
    static void criarContas() throws Exception {
        // como dono do banco (no Supabase, isso é o cadastro feito pelo Auth e pelo site)
        try (Connection c = DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute("""
                    insert into auth.users (id, email) values
                      ('%s', 'luna@exemplo.com'), ('%s', 'nova@exemplo.com') on conflict do nothing;
                    insert into public.profiles (id, username, display_name, avatar_path)
                      values ('%s', 'luna.pc', 'Luna', '%s/perfil/foto.jpg') on conflict do nothing;
                    """.formatted(LUNA, SEM_PERFIL, LUNA, LUNA));
        }
    }

    @Test
    void meMostraOPerfilDoBanco() throws Exception {
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(LUNA.toString()).claim("email", "luna@exemplo.com"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(LUNA.toString()))
                .andExpect(jsonPath("$.email").value("luna@exemplo.com"))
                .andExpect(jsonPath("$.perfil.username").value("luna.pc"))
                .andExpect(jsonPath("$.perfil.nome").value("Luna"))
                .andExpect(jsonPath("$.perfil.fotoPath").value(LUNA + "/perfil/foto.jpg"));
    }

    @Test
    void contaSemPerfilVemComPerfilVazio() throws Exception {
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(SEM_PERFIL.toString()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.perfil").doesNotExist());
    }

    @Test
    void apiEntraComoPopApi() {
        assertThat(jdbc.queryForObject("select current_user", String.class)).isEqualTo("pop_api");
    }

    @Test
    void apiLeAsTabelasDoAppMesmoComRls() {
        assertThat(jdbc.queryForObject("select count(*) from public.profiles", Integer.class)).isPositive();
    }

    @Test
    void apiNaoVeContasNemSenhas() {
        assertThatThrownBy(() -> jdbc.queryForList("select * from auth.users"))
                .isInstanceOf(DataAccessException.class)
                .hasStackTraceContaining("permission denied");
    }

    @Test
    void apiNaoMexeNasFotosDireto() {
        assertThatThrownBy(() -> jdbc.queryForList("select * from storage.objects"))
                .isInstanceOf(DataAccessException.class)
                .hasStackTraceContaining("permission denied");
    }

    /** A chave do site (anon) e as contas logadas não leem nem gravam nada direto; só a API. */
    @Test
    void siteNaoAcessaOBancoDireto() throws Exception {
        confereQueOSiteNaoAcessa();
    }

    /** Rodar o schema.sql de novo (por exemplo, numa mudança de tabela) não pode reabrir o acesso direto. */
    @Test
    void rodarOSchemaDeNovoNaoReabreOAcesso() throws Exception {
        try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute(java.nio.file.Files.readString(java.nio.file.Path.of("../supabase/schema.sql")));
        }
        confereQueOSiteNaoAcessa();
    }

    /** As funções que o site chamava antes da API foram apagadas: as regras agora ficam só no Java. */
    @Test
    void funcoesAntigasDoSiteNaoExistemMais() {
        assertThat(jdbc.queryForObject("""
                select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname in ('get_profile', 'profile_cards', 'profile_folders',
                       'search_profiles', 'follow_list', 'photo_visible', 'clear_collection', 'scope_visible', 'card_in_binder')
                """, Integer.class)).isZero();
    }

    private static void confereQueOSiteNaoAcessa() throws Exception {
        for (String papel : new String[] {"anon", "authenticated"}) {
            for (String comando : new String[] {
                    "select * from public.cards",
                    "select * from public.profiles",
                    "insert into public.follows (follower_id, following_id) values (gen_random_uuid(), gen_random_uuid())",
                    "select * from public.notifications",
                    "update public.notifications set read_at = now()",
                    "select * from public.stats"}) {
                try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
                    c.createStatement().execute("set role " + papel);
                    assertThatThrownBy(() -> c.createStatement().execute(comando))
                            .as(papel + ": " + comando)
                            .hasMessageContaining("permission denied");
                }
            }
        }
        try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
                java.sql.ResultSet r = c.createStatement().executeQuery(
                        "select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects'")) {
            r.next();
            assertThat(r.getInt(1)).as("regras de fotos para o site").isZero();
        }
    }
}
