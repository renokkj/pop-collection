package com.popcollection.api;

import static org.hamcrest.Matchers.aMapWithSize;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.jayway.jsonpath.JsonPath;
import com.popcollection.api.foto.FotosIndisponiveis;
import com.popcollection.api.foto.StorageClient;

/**
 * Fotos com o banco de verdade: quem pode ver cada foto (as mesmas regras do photo_visible do schema.sql)
 * e a limpeza do Storage quando um card ou pasta larga uma foto. O Storage em si é simulado.
 */
@SpringBootTest
@AutoConfigureMockMvc
class FotoIntegracaoTest extends BancoDeTeste {

    static final UUID ANA = UUID.fromString("88888888-8888-8888-8888-888888888888");
    static final UUID BIA = UUID.fromString("99999999-9999-9999-9999-999999999999");
    static final UUID CRIS = UUID.fromString("aaaaaaaa-9999-9999-9999-999999999999");

    @Autowired
    MockMvc mvc;

    @MockitoBean
    StorageClient storage;

    @BeforeAll
    static void contas() throws Exception {
        sql("""
                insert into auth.users (id, email) values ('%1$s', 'ana@exemplo.com'), ('%2$s', 'bia@exemplo.com'),
                  ('%3$s', 'cris@exemplo.com') on conflict do nothing;
                insert into public.profiles (id, username, display_name, avatar_path, binder_visibility, wishlist_visibility)
                values ('%1$s', 'ana.fotos', 'Ana', null, 'todos', 'todos'),
                       ('%2$s', 'bia.fotos', 'Bia', '%2$s/perfil/eu.jpg', 'todos', 'so_eu'),
                       ('%3$s', 'cris.fotos', 'Cris', null, 'so_eu', 'so_eu')
                on conflict do nothing;
                insert into public.cards (user_id, name, kind, image_path, arrived, in_binder) values
                  ('%2$s', 'binder da Bia', 'binder', '%2$s/binder.jpg', true, true),
                  ('%2$s', 'compra que chegou', 'compra', '%2$s/chegou.jpg', true, true),
                  ('%2$s', 'compra a caminho', 'compra', '%2$s/caminho.jpg', false, true),
                  ('%2$s', 'wishlist da Bia', 'wishlist', '%2$s/desejo.jpg', false, false),
                  ('%3$s', 'binder da Cris', 'binder', '%3$s/binder.jpg', true, true);
                insert into public.folders (user_id, name, scope, cover_path) values
                  ('%2$s', 'Capa visível', 'binder', '%2$s/pastas/capa.jpg'),
                  ('%2$s', 'Capa escondida', 'wishlist', '%2$s/pastas/capa-desejo.jpg');
                """.formatted(ANA, BIA, CRIS));
    }

    @BeforeEach
    void storageLigado() {
        when(storage.configurado()).thenReturn(true);
        when(storage.assinarEnvio(anyString())).thenReturn("token-de-envio");
        when(storage.assinarLeitura(anyCollection(), anyInt())).thenAnswer(inv -> {
            Map<String, String> links = new LinkedHashMap<>();
            for (Object p : inv.<Collection<?>>getArgument(0)) {
                links.put(p.toString(), "https://link/" + p);
            }
            return links;
        });
    }

    static void sql(String comando) throws Exception {
        try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute(comando);
        }
    }

    static RequestPostProcessor como(UUID quem) {
        return jwt().jwt(j -> j.subject(quem.toString()));
    }

    static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder req, String corpo) {
        return req.contentType(MediaType.APPLICATION_JSON).content(corpo);
    }

    @Test
    void envioGanhaUmCaminhoNovoNaPastaDaPessoa() throws Exception {
        mvc.perform(json(post("/api/fotos/envio"), "{\"tipo\":\"pasta\"}").with(como(ANA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.path", matchesPattern(ANA + "/pastas/[0-9a-f-]{36}\\.jpg")))
                .andExpect(jsonPath("$.token").value("token-de-envio"));

        mvc.perform(json(post("/api/fotos/envio"), "{\"tipo\":\"outra\"}").with(como(ANA)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.tipo").exists());
    }

    @Test
    void linksSoParaAsFotosQueAPessoaPodeVer() throws Exception {
        String pedido = """
                {"paths":["%1$s/qualquer.jpg","%2$s/perfil/eu.jpg","%2$s/binder.jpg","%2$s/chegou.jpg",
                          "%2$s/caminho.jpg","%2$s/desejo.jpg","%2$s/pastas/capa.jpg","%2$s/pastas/capa-desejo.jpg",
                          "%3$s/binder.jpg"],"segundos":3600}
                """.formatted(ANA, BIA, CRIS);

        mvc.perform(json(post("/api/fotos/links"), pedido).with(como(ANA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.links", aMapWithSize(5)))
                .andExpect(jsonPath("$.links", hasKey(ANA + "/qualquer.jpg")))
                .andExpect(jsonPath("$.links", hasKey(BIA + "/perfil/eu.jpg")))
                .andExpect(jsonPath("$.links", hasKey(BIA + "/binder.jpg")))
                .andExpect(jsonPath("$.links", hasKey(BIA + "/chegou.jpg")))
                .andExpect(jsonPath("$.links", hasKey(BIA + "/pastas/capa.jpg")))
                .andExpect(jsonPath("$.links", not(hasKey(BIA + "/caminho.jpg"))))
                .andExpect(jsonPath("$.links", not(hasKey(BIA + "/desejo.jpg"))))
                .andExpect(jsonPath("$.links", not(hasKey(CRIS + "/binder.jpg"))));

        // a dona vê tudo o que é dela, mesmo o que está em "Somente eu"
        mvc.perform(json(post("/api/fotos/links"), "{\"paths\":[\"%s/desejo.jpg\"]}".formatted(BIA)).with(como(BIA)))
                .andExpect(jsonPath("$.links", aMapWithSize(1)));
    }

    @Test
    void linksConfereOsLimites() throws Exception {
        mvc.perform(json(post("/api/fotos/links"), "{\"paths\":[]}").with(como(ANA)))
                .andExpect(status().isBadRequest());
        mvc.perform(json(post("/api/fotos/links"), "{\"paths\":[\"a/b.jpg\"],\"segundos\":5}").with(como(ANA)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.segundos").exists());
        mvc.perform(json(post("/api/fotos/links"), "{\"paths\":[\"%s/../x.jpg\"]}".formatted(ANA)).with(como(ANA)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void apagarCardApagaAFotoQuandoNinguemMaisUsa() throws Exception {
        String foto = ANA + "/sozinha.jpg";
        String card = criar(ANA, "/api/cards", "{\"name\":\"com foto\",\"kind\":\"binder\",\"image_path\":\"%s\"}".formatted(foto));
        clearInvocations(storage);

        mvc.perform(delete("/api/cards/" + card).with(como(ANA))).andExpect(status().isNoContent());

        verify(storage).apagar(List.of(foto));
    }

    @Test
    void fotoQueAindaEhCapaDePastaNaoEApagada() throws Exception {
        String foto = ANA + "/capa-e-card.jpg";
        String card = criar(ANA, "/api/cards", "{\"name\":\"capa\",\"kind\":\"binder\",\"image_path\":\"%s\"}".formatted(foto));
        criar(ANA, "/api/pastas", "{\"name\":\"Com capa\",\"scope\":\"binder\",\"cover_path\":\"%s\"}".formatted(foto));
        clearInvocations(storage);

        mvc.perform(delete("/api/cards/" + card).with(como(ANA))).andExpect(status().isNoContent());

        verify(storage).apagar(List.of());
    }

    @Test
    void trocarAFotoOuACapaApagaAAntiga() throws Exception {
        String card = criar(ANA, "/api/cards", "{\"name\":\"troca\",\"kind\":\"binder\",\"image_path\":\"%s/velha.jpg\"}".formatted(ANA));
        String pasta = criar(ANA, "/api/pastas", "{\"name\":\"Troca capa\",\"scope\":\"binder\",\"cover_path\":\"%s/pastas/velha.jpg\"}".formatted(ANA));
        clearInvocations(storage);

        mvc.perform(json(patch("/api/cards/" + card), "{\"image_path\":\"%s/nova.jpg\"}".formatted(ANA)).with(como(ANA)))
                .andExpect(status().isOk());
        verify(storage).apagar(List.of(ANA + "/velha.jpg"));

        mvc.perform(json(patch("/api/cards/" + card), "{\"name\":\"só o nome\"}").with(como(ANA)))
                .andExpect(status().isOk());
        verify(storage, never()).apagar(List.of(ANA + "/nova.jpg"));

        mvc.perform(json(patch("/api/pastas/" + pasta), "{\"cover_path\":null}").with(como(ANA)))
                .andExpect(status().isOk());
        verify(storage).apagar(List.of(ANA + "/pastas/velha.jpg"));
    }

    @Test
    void cardRecusadoNaoApagaNada() throws Exception {
        String card = criar(ANA, "/api/cards", "{\"name\":\"fica\",\"kind\":\"binder\",\"image_path\":\"%s/fica.jpg\"}".formatted(ANA));
        clearInvocations(storage);

        mvc.perform(json(patch("/api/cards/" + card), "{\"image_path\":\"%s/outra.jpg\",\"price\":10}".formatted(ANA)).with(como(ANA)))
                .andExpect(status().isBadRequest());

        verify(storage, never()).apagar(anyCollection());
    }

    @Test
    void apagarSoFotosDaPropriaPastaQueNaoEstaoEmUso() throws Exception {
        mvc.perform(json(delete("/api/fotos"), "{\"paths\":[\"%s/binder.jpg\"]}".formatted(BIA)).with(como(ANA)))
                .andExpect(status().isBadRequest());

        clearInvocations(storage);
        mvc.perform(json(delete("/api/fotos"), "{\"paths\":[\"%1$s/perfil/eu.jpg\",\"%1$s/perfil/antiga.jpg\"]}".formatted(BIA))
                .with(como(BIA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.apagadas").value(1));
        verify(storage).apagar(List.of(BIA + "/perfil/antiga.jpg"));
    }

    @Test
    void semStorageAsRotasDeFotosDao503() throws Exception {
        when(storage.assinarEnvio(anyString())).thenThrow(new FotosIndisponiveis("falta a chave SUPABASE_SECRET_KEY"));

        mvc.perform(json(post("/api/fotos/envio"), "{\"tipo\":\"card\"}").with(como(ANA)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.title").value("Fotos indisponíveis"));
    }

    String criar(UUID quem, String url, String corpo) throws Exception {
        String resposta = mvc.perform(json(post(url), corpo).with(como(quem)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(resposta, "$.id");
    }
}
