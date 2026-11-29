package com.popcollection.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.popcollection.api.foto.StorageClient;

/** Páginas na pesquisa e no perfil de alguém, e o cache das respostas (ETag) com o banco de verdade. */
@SpringBootTest
@AutoConfigureMockMvc
class PaginacaoECacheIntegracaoTest extends BancoDeTeste {

    static final UUID RUI = UUID.fromString("a1111111-bbbb-4bbb-8bbb-111111111111");
    static final UUID SOL = UUID.fromString("a2222222-bbbb-4bbb-8bbb-222222222222");

    @Autowired
    MockMvc mvc;

    @MockitoBean
    StorageClient storage;

    @BeforeAll
    static void dados() throws Exception {
        sql("""
                insert into auth.users (id, email) values ('%1$s', 'rui@exemplo.com'), ('%2$s', 'sol@exemplo.com')
                  on conflict do nothing;
                insert into public.profiles (id, username, display_name, wishlist_visibility)
                  values ('%1$s', 'rui.pag', 'Rui', 'todos'), ('%2$s', 'sol.pag', 'Sol', 'so_eu')
                  on conflict do nothing;
                -- 25 colecionadores que aparecem na busca por "pagteste"
                insert into auth.users (id, email)
                  select ('b0000000-bbbb-4bbb-8bbb-' || lpad(i::text, 12, '0'))::uuid, 'p' || i || '@exemplo.com'
                    from generate_series(1, 25) i on conflict do nothing;
                insert into public.profiles (id, username, display_name)
                  select ('b0000000-bbbb-4bbb-8bbb-' || lpad(i::text, 12, '0'))::uuid, 'pagteste' || lpad(i::text, 2, '0'), 'Pessoa ' || i
                    from generate_series(1, 25) i on conflict do nothing;
                -- 130 cards no Binder da Sol
                insert into public.cards (user_id, name, kind, arrived, in_binder, price, arrived_at)
                  select '%2$s', 'card ' || lpad(i::text, 3, '0'), 'binder', true, true, 0, now() - i * interval '1 minute'
                    from generate_series(1, 130) i;
                """.formatted(RUI, SOL));
    }

    static void sql(String comando) throws Exception {
        try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute(comando);
        }
    }

    static RequestPostProcessor como(UUID quem) {
        return jwt().jwt(j -> j.subject(quem.toString()));
    }

    @Test
    void pesquisaVemDe20Em20() throws Exception {
        mvc.perform(get("/api/perfis").param("busca", "pagteste").param("pagina", "0").with(como(RUI)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens", hasSize(20)))
                .andExpect(jsonPath("$.itens[0].username").value("pagteste01"))
                .andExpect(jsonPath("$.pagina").value(0))
                .andExpect(jsonPath("$.tamanho").value(20))
                .andExpect(jsonPath("$.tem_mais").value(true));
        mvc.perform(get("/api/perfis").param("busca", "pagteste").param("pagina", "1").with(como(RUI)))
                .andExpect(jsonPath("$.itens", hasSize(5)))
                .andExpect(jsonPath("$.itens[0].username").value("pagteste21"))
                .andExpect(jsonPath("$.tem_mais").value(false));
        // sem "pagina": a lista simples que as versões antigas do site esperam
        mvc.perform(get("/api/perfis").param("busca", "pagteste").with(como(RUI)))
                .andExpect(jsonPath("$", hasSize(20)));
        mvc.perform(get("/api/perfis").param("busca", "pagteste").param("pagina", "-1").with(como(RUI)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void binderDeAlguemVemDe120Em120() throws Exception {
        mvc.perform(get("/api/perfis/sol.pag").with(como(RUI)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.perfil.binder_count").value(130))
                .andExpect(jsonPath("$.binder.cards", hasSize(120)))
                .andExpect(jsonPath("$.binder.cards[0].name").value("card 001"))
                .andExpect(jsonPath("$.binder.tem_mais").value(true));
        mvc.perform(get("/api/perfis/sol.pag/cards").param("parte", "binder").param("pagina", "1").with(como(RUI)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens", hasSize(10)))
                .andExpect(jsonPath("$.itens[0].name").value("card 121"))
                .andExpect(jsonPath("$.itens[0].price").doesNotExist())
                .andExpect(jsonPath("$.tem_mais").value(false));
        // Wishlist em "Somente eu", parte que não existe e perfil que não existe
        mvc.perform(get("/api/perfis/sol.pag/cards").param("parte", "wishlist").with(como(RUI)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/perfis/sol.pag/cards").param("parte", "compras").with(como(RUI)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/perfis/ninguem.pag/cards").param("parte", "binder").with(como(RUI)))
                .andExpect(status().isNotFound());
        // perfil com poucos cards: tudo na primeira página
        mvc.perform(get("/api/perfis/rui.pag").with(como(SOL)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.binder.tem_mais").value(false));
    }

    @Test
    void colecaoUsaACopiaDoNavegadorEnquantoNadaMuda() throws Exception {
        var primeira = mvc.perform(get("/api/colecao").with(como(RUI)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "private, no-cache"))
                .andReturn().getResponse();
        String etag = primeira.getHeader(HttpHeaders.ETAG);
        assertThat(etag).isNotBlank();

        // nada mudou: 304, sem corpo
        var igual = mvc.perform(get("/api/colecao").header(HttpHeaders.IF_NONE_MATCH, etag).with(como(RUI)))
                .andExpect(status().isNotModified())
                .andReturn().getResponse();
        assertThat(igual.getContentAsByteArray()).isEmpty();

        // gravação nunca fica em cache
        mvc.perform(post("/api/cards").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Novo\",\"kind\":\"binder\"}").with(como(RUI)))
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"));

        // mudou: resposta nova, com outra ETag
        var nova = mvc.perform(get("/api/colecao").header(HttpHeaders.IF_NONE_MATCH, etag).with(como(RUI)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cards", hasSize(1)))
                .andReturn().getResponse();
        assertThat(nova.getHeader(HttpHeaders.ETAG)).isNotEqualTo(etag);

        // a resposta de uma pessoa nunca serve para outra: a ETag é do conteúdo
        mvc.perform(get("/api/colecao").header(HttpHeaders.IF_NONE_MATCH, nova.getHeader(HttpHeaders.ETAG)).with(como(SOL)))
                .andExpect(status().isOk());
    }
}
