package com.popcollection.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.popcollection.api.foto.StorageClient;

/**
 * Perfis, seguidores e avisos com o banco de verdade: as mesmas regras das funções get_profile,
 * profile_cards, search_profiles e follow_list do schema.sql, agora do ponto de vista de quem chama a API.
 */
@SpringBootTest
@AutoConfigureMockMvc
class PerfilIntegracaoTest extends BancoDeTeste {

    static final UUID LIA = UUID.fromString("11111111-aaaa-4aaa-8aaa-111111111111");
    static final UUID MEL = UUID.fromString("22222222-aaaa-4aaa-8aaa-222222222222");
    static final UUID NINA = UUID.fromString("33333333-aaaa-4aaa-8aaa-333333333333");
    static final UUID OTO = UUID.fromString("44444444-aaaa-4aaa-8aaa-444444444444");

    @Autowired
    MockMvc mvc;

    @MockitoBean
    StorageClient storage;

    @BeforeAll
    static void contas() throws Exception {
        sql("""
                insert into auth.users (id, email) values ('%s', 'lia@exemplo.com'), ('%s', 'mel@exemplo.com'),
                  ('%s', 'nina@exemplo.com'), ('%s', 'oto@exemplo.com') on conflict do nothing
                """.formatted(LIA, MEL, NINA, OTO));
    }

    static void sql(String comando) throws Exception {
        try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute(comando);
        }
    }

    static String valor(String consulta) throws Exception {
        try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
                ResultSet r = c.createStatement().executeQuery(consulta)) {
            return r.next() ? r.getString(1) : null;
        }
    }

    static RequestPostProcessor como(UUID quem) {
        return jwt().jwt(j -> j.subject(quem.toString()));
    }

    static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder req, String corpo) {
        return req.contentType(MediaType.APPLICATION_JSON).content(corpo);
    }

    void criarPerfil(UUID quem, String corpo) throws Exception {
        mvc.perform(json(post("/api/perfil"), corpo).with(como(quem))).andExpect(status().isCreated());
    }

    @Test
    void criaEEditaOProprioPerfil() throws Exception {
        mvc.perform(get("/api/perfil").with(como(LIA))).andExpect(status().isNotFound());

        mvc.perform(json(post("/api/perfil"), """
                {"username":" @Lia.Pop ","display_name":"Lia","binder_visibility":"so_eu","favorite_groups":["aespa","IVE"]}
                """).with(como(LIA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("lia.pop"))
                .andExpect(jsonPath("$.binder_visibility").value("so_eu"))
                .andExpect(jsonPath("$.wishlist_visibility").value("todos"))
                .andExpect(jsonPath("$.favorite_groups", contains("aespa", "IVE")))
                .andExpect(jsonPath("$.followers").value(0));

        mvc.perform(json(post("/api/perfil"), "{\"username\":\"outra.lia\",\"display_name\":\"Lia\"}").with(como(LIA)))
                .andExpect(status().isConflict());

        mvc.perform(json(patch("/api/perfil"), "{\"display_name\":\"Lia Pop\",\"favorite_groups\":[]}").with(como(LIA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.display_name").value("Lia Pop"))
                .andExpect(jsonPath("$.favorite_groups", hasSize(0)))
                .andExpect(jsonPath("$.username").value("lia.pop"));
    }

    @Test
    void usernameRepetidoOuInvalidoERecusado() throws Exception {
        criarPerfil(MEL, "{\"username\":\"mel.cards\",\"display_name\":\"Mel\"}");
        UUID NOVA = UUID.fromString("88888888-aaaa-4aaa-8aaa-888888888888");
        sql("insert into auth.users (id, email) values ('%s', 'nova@exemplo.com') on conflict do nothing".formatted(NOVA));

        mvc.perform(json(post("/api/perfil"), "{\"username\":\"MEL.cards\",\"display_name\":\"Outra\"}").with(como(NOVA)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("@mel.cards já está em uso."));
        mvc.perform(json(post("/api/perfil"), "{\"username\":\"admin\",\"display_name\":\"X\"}").with(como(NOVA)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.username").exists());
        mvc.perform(json(post("/api/perfil"), "{\"username\":\"a..b\",\"display_name\":\"X\",\"id\":\"%s\"}".formatted(MEL)).with(como(NOVA)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.username").exists())
                .andExpect(jsonPath("$.campos.id").value("Campo desconhecido."));

        mvc.perform(get("/api/perfil/disponivel").param("username", "mel.cards").with(como(NOVA)))
                .andExpect(jsonPath("$.disponivel").value(false));
        mvc.perform(get("/api/perfil/disponivel").param("username", "mel.cards").with(como(MEL)))
                .andExpect(jsonPath("$.disponivel").value(true));
        mvc.perform(get("/api/perfil/disponivel").param("username", "@Livre_1").with(como(NOVA)))
                .andExpect(jsonPath("$.username").value("livre_1"))
                .andExpect(jsonPath("$.disponivel").value(true));
    }

    @Test
    void fotoDePerfilSoNaPastaPerfilETrocarApagaAAntiga() throws Exception {
        when(storage.configurado()).thenReturn(true);
        criarPerfil(NINA, "{\"username\":\"nina.k\",\"display_name\":\"Nina\",\"avatar_path\":\"%s/perfil/a.jpg\"}".formatted(NINA));

        mvc.perform(json(patch("/api/perfil"), "{\"avatar_path\":\"%s/b.jpg\"}".formatted(NINA)).with(como(NINA)))
                .andExpect(status().isBadRequest());
        mvc.perform(json(patch("/api/perfil"), "{\"avatar_path\":\"%s/perfil/b.jpg\"}".formatted(NINA)).with(como(NINA)))
                .andExpect(status().isOk());

        verify(storage).apagar(List.of(NINA + "/perfil/a.jpg"));
    }

    @Test
    void visitaPesquisaSegueEAvisa() throws Exception {
        UUID ana = UUID.fromString("55555555-aaaa-4aaa-8aaa-555555555555");
        UUID bea = UUID.fromString("66666666-aaaa-4aaa-8aaa-666666666666");
        sql("insert into auth.users (id, email) values ('%s', 'ana.v@exemplo.com'), ('%s', 'bea.v@exemplo.com') on conflict do nothing"
                .formatted(ana, bea));
        criarPerfil(ana, "{\"username\":\"ana.visita\",\"display_name\":\"Ána Souza\",\"favorite_groups\":[\"Stray Kids\"]}");
        criarPerfil(bea, "{\"username\":\"bea.visita\",\"display_name\":\"Bea\",\"wishlist_visibility\":\"so_eu\"}");
        sql("""
                insert into public.cards (user_id, name, kind, arrived, in_binder, price) values
                  ('%1$s', 'binder', 'binder', true, true, 0),
                  ('%1$s', 'chegou', 'compra', true, true, 30),
                  ('%1$s', 'a caminho', 'compra', false, true, 30),
                  ('%1$s', 'quero', 'wishlist', false, false, 0);
                insert into public.folders (user_id, name, scope) values ('%1$s', 'Pasta da Bea', 'binder');
                """.formatted(bea));

        // visita: o Binder aparece (só foto, nome, grupo e pasta), a Wishlist em "Somente eu" não
        mvc.perform(get("/api/perfis/@Bea.Visita").with(como(ana)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.perfil.binder_visible").value(true))
                .andExpect(jsonPath("$.perfil.wishlist_visible").value(false))
                .andExpect(jsonPath("$.perfil.binder_count").value(2))
                .andExpect(jsonPath("$.perfil.wishlist_count").value(nullValue()))
                .andExpect(jsonPath("$.perfil.is_me").value(false))
                .andExpect(jsonPath("$.binder.cards", hasSize(2)))
                .andExpect(jsonPath("$.binder.cards[0].price").doesNotExist())
                .andExpect(jsonPath("$.binder.pastas[0].name").value("Pasta da Bea"))
                .andExpect(jsonPath("$.wishlist").value(nullValue()));
        // a dona vê a própria Wishlist
        mvc.perform(get("/api/perfis/bea.visita").with(como(bea)))
                .andExpect(jsonPath("$.perfil.is_me").value(true))
                .andExpect(jsonPath("$.wishlist.cards", hasSize(1)));
        mvc.perform(get("/api/perfis/ninguem.aqui").with(como(ana))).andExpect(status().isNotFound());

        // pesquisa sem acento, por nome e por grupo favorito
        mvc.perform(get("/api/perfis").param("busca", "ana sou").with(como(bea)))
                .andExpect(jsonPath("$[0].username").value("ana.visita"));
        mvc.perform(get("/api/perfis").param("busca", "stray").with(como(bea)))
                .andExpect(jsonPath("$[0].username").value("ana.visita"))
                .andExpect(jsonPath("$[0].i_follow").value(false));
        mvc.perform(get("/api/perfis").param("busca", "a").with(como(bea))).andExpect(status().isBadRequest());

        // seguir: repetir não dá erro, a pessoa seguida ganha um aviso
        mvc.perform(put("/api/seguindo/" + bea).with(como(ana))).andExpect(status().isNoContent());
        mvc.perform(put("/api/seguindo/" + bea).with(como(ana))).andExpect(status().isNoContent());
        mvc.perform(put("/api/seguindo/" + ana).with(como(ana))).andExpect(status().isBadRequest());
        mvc.perform(put("/api/seguindo/" + UUID.randomUUID()).with(como(ana))).andExpect(status().isNotFound());

        mvc.perform(get("/api/perfis/bea.visita").with(como(ana)))
                .andExpect(jsonPath("$.perfil.followers").value(1))
                .andExpect(jsonPath("$.perfil.i_follow").value(true))
                .andExpect(jsonPath("$.perfil.follows_me").value(false));
        mvc.perform(get("/api/perfis/" + bea + "/seguidores").with(como(bea)))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].username").value("ana.visita"))
                .andExpect(jsonPath("$[0].i_follow").value(false));
        mvc.perform(get("/api/perfis/" + ana + "/seguindo").with(como(ana)))
                .andExpect(jsonPath("$[0].username").value("bea.visita"))
                .andExpect(jsonPath("$[0].i_follow").value(true));

        mvc.perform(get("/api/avisos").with(como(bea)))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].type").value("novo_seguidor"))
                .andExpect(jsonPath("$[0].read_at").value(nullValue()))
                .andExpect(jsonPath("$[0].de.username").value("ana.visita"));
        mvc.perform(get("/api/avisos").with(como(ana))).andExpect(jsonPath("$", hasSize(0)));

        mvc.perform(post("/api/avisos/lidos").with(como(bea))).andExpect(status().isNoContent());
        assertThat(valor("select count(*) from notifications where user_id = '%s' and read_at is null".formatted(bea))).isEqualTo("0");

        mvc.perform(get("/api/perfil").with(como(ana))).andExpect(jsonPath("$.following").value(1));
        mvc.perform(delete("/api/seguindo/" + bea).with(como(ana))).andExpect(status().isNoContent());
        mvc.perform(get("/api/perfil").with(como(ana))).andExpect(jsonPath("$.following").value(0));
    }

    @Test
    void quemNaoTemPerfilNaoSegue() throws Exception {
        UUID sem = UUID.fromString("77777777-aaaa-4aaa-8aaa-777777777777");
        sql("insert into auth.users (id, email) values ('%s', 'sem@exemplo.com') on conflict do nothing".formatted(sem));
        criarPerfil(OTO, "{\"username\":\"oto.pc\",\"display_name\":\"Oto\"}");

        mvc.perform(put("/api/seguindo/" + OTO).with(como(sem))).andExpect(status().isConflict());
    }
}
