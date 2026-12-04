package com.popcollection.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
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
import java.util.UUID;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.jayway.jsonpath.JsonPath;

/** Cards, grupos e pastas gravados no banco de verdade, com o usuário pop_api e as regras do schema.sql. */
@SpringBootTest
@AutoConfigureMockMvc
class ColecaoIntegracaoTest extends BancoDeTeste {

    static final UUID CAIO = UUID.fromString("66666666-6666-6666-6666-666666666666");
    static final UUID DUDA = UUID.fromString("77777777-7777-7777-7777-777777777777");

    @Autowired
    MockMvc mvc;

    @BeforeAll
    static void contas() throws Exception {
        sql("insert into auth.users (id, email) values ('%s', 'caio@exemplo.com'), ('%s', 'duda@exemplo.com') on conflict do nothing"
                .formatted(CAIO, DUDA));
    }

    static void sql(String comando) throws Exception {
        try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute(comando);
        }
    }

    static long conta(String consulta) throws Exception {
        try (Connection c = DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
                ResultSet r = c.createStatement().executeQuery(consulta)) {
            r.next();
            return r.getLong(1);
        }
    }

    static RequestPostProcessor como(UUID quem) {
        return jwt().jwt(j -> j.subject(quem.toString()));
    }

    static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder req, String corpo) {
        return req.contentType(MediaType.APPLICATION_JSON).content(corpo);
    }

    String criar(UUID quem, String url, String corpo) throws Exception {
        String resposta = mvc.perform(json(post(url), corpo).with(como(quem)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(resposta, "$.id");
    }

    @Test
    void cadastraVariosCardsComOsPadroesDoBanco() throws Exception {
        String pasta = criar(CAIO, "/api/pastas", "{\"name\":\"aespa\",\"scope\":\"binder\"}");
        mvc.perform(json(post("/api/cards/lote"), """
                [{"name":" Karina ","artist":"aespa","price":32.5,"shipping":"10","purchased_on":"2026-11-20",
                  "folder_id":"%s","image_path":"%s/foto.jpg"},
                 {"name":"Winter","kind":"binder","seller":""}]
                """.formatted(pasta, CAIO)).with(como(CAIO)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].name").value("Karina"))
                .andExpect(jsonPath("$[0].user_id").value(CAIO.toString()))
                .andExpect(jsonPath("$[0].price").value(32.50))
                .andExpect(jsonPath("$[0].purchase_type").value("individual"))
                .andExpect(jsonPath("$[0].in_binder").value(true))
                .andExpect(jsonPath("$[0].folder_id").value(pasta))
                .andExpect(jsonPath("$[1].kind").value("binder"))
                .andExpect(jsonPath("$[1].seller").value(nullValue()))
                .andExpect(jsonPath("$[1].purchased_on").isNotEmpty())
                .andExpect(jsonPath("$[1].created_at").value(org.hamcrest.Matchers.endsWith("Z")));
    }

    @Test
    void loteComUmCardErradoNaoGravaNenhum() throws Exception {
        long antes = conta("select count(*) from cards where user_id = '%s'".formatted(CAIO));
        mvc.perform(json(post("/api/cards/lote"), "[{\"name\":\"Ningning\"},{\"name\":\"\",\"price\":-1}]").with(como(CAIO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos['[1].name']").value("Preencha este campo."))
                .andExpect(jsonPath("$.campos['[1].price']").value("Não pode ser negativo."));
        assertThat(conta("select count(*) from cards where user_id = '%s'".formatted(CAIO))).isEqualTo(antes);
    }

    @Test
    void naoDeixaMexerEmCampoQueNaoEDoSite() throws Exception {
        mvc.perform(json(post("/api/cards"), "{\"name\":\"X\",\"user_id\":\"%s\"}".formatted(DUDA)).with(como(CAIO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.user_id").value("Campo desconhecido."));
    }

    @Test
    void binderEWishlistNaoTemValores() throws Exception {
        mvc.perform(json(post("/api/cards"), "{\"name\":\"Giselle\",\"kind\":\"wishlist\",\"price\":10}").with(como(CAIO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.kind").exists());
    }

    @Test
    void fotoSoNaPastaDaPropriaPessoa() throws Exception {
        mvc.perform(json(post("/api/cards"), "{\"name\":\"X\",\"image_path\":\"%s/foto.jpg\"}".formatted(DUDA)).with(como(CAIO)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.image_path").exists());
    }

    @Test
    void ninguemVeNemAlteraOCardDosOutros() throws Exception {
        String card = criar(CAIO, "/api/cards", "{\"name\":\"Só do Caio\"}");
        String grupoDoCaio = criar(CAIO, "/api/grupos", "{\"name\":\"Pedido do Caio\"}");

        mvc.perform(json(patch("/api/cards/" + card), "{\"name\":\"Roubado\"}").with(como(DUDA)))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/cards/" + card).with(como(DUDA))).andExpect(status().isNotFound());
        mvc.perform(get("/api/cards").with(como(DUDA)))
                .andExpect(jsonPath("$[?(@.id == '%s')]".formatted(card)).isEmpty());
        // nem colocar um card próprio no grupo de outra pessoa
        mvc.perform(json(post("/api/cards"), "{\"name\":\"Da Duda\",\"group_id\":\"%s\"}".formatted(grupoDoCaio)).with(como(DUDA)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.group_id").value("Grupo não encontrado."));
        mvc.perform(get("/api/cards").with(como(DUDA))).andExpect(status().isOk());
    }

    @Test
    void editaSoOsCamposEnviados() throws Exception {
        String grupo = criar(CAIO, "/api/grupos", "{\"name\":\"Álbum\",\"shipping\":20}");
        String card = criar(CAIO, "/api/cards", "{\"name\":\"Karina\",\"price\":30,\"group_id\":\"%s\"}".formatted(grupo));

        mvc.perform(json(patch("/api/cards/" + card), "{\"paid_price\":true,\"group_id\":null}").with(como(CAIO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paid_price").value(true))
                .andExpect(jsonPath("$.group_id").value(nullValue()))
                .andExpect(jsonPath("$.price").value(30.00))
                .andExpect(jsonPath("$.name").value("Karina"));
    }

    @Test
    void todosChegaram() throws Exception {
        String a = criar(CAIO, "/api/cards", "{\"name\":\"A\"}");
        String b = criar(CAIO, "/api/cards", "{\"name\":\"B\"}");
        mvc.perform(json(patch("/api/cards"), """
                {"ids":["%s","%s"],"alteracao":{"arrived":true,"arrived_at":"2026-11-28T17:30:00-03:00"}}
                """.formatted(a, b)).with(como(CAIO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].arrived").value(true))
                .andExpect(jsonPath("$[0].arrived_at").value("2026-11-28T20:30:00Z"));
        // um id de outra pessoa na lista: nada muda
        String daDuda = criar(DUDA, "/api/cards", "{\"name\":\"D\"}");
        mvc.perform(json(patch("/api/cards"), "{\"ids\":[\"%s\",\"%s\"],\"alteracao\":{\"arrived\":false}}".formatted(a, daDuda))
                .with(como(CAIO)))
                .andExpect(status().isNotFound());
        assertThat(conta("select count(*) from cards where id = '%s' and arrived".formatted(a))).isEqualTo(1);
    }

    @Test
    void apagarVariosDeUmaVez() throws Exception {
        String a = criar(CAIO, "/api/cards", "{\"name\":\"A\",\"kind\":\"binder\"}");
        String b = criar(CAIO, "/api/cards", "{\"name\":\"B\",\"kind\":\"wishlist\"}");
        String fica = criar(CAIO, "/api/cards", "{\"name\":\"Fica\",\"kind\":\"binder\"}");
        String daDuda = criar(DUDA, "/api/cards", "{\"name\":\"D\"}");

        // um id de outra pessoa na lista: nada é apagado
        mvc.perform(json(post("/api/cards/apagar"), "{\"ids\":[\"%s\",\"%s\"]}".formatted(a, daDuda)).with(como(CAIO)))
                .andExpect(status().isNotFound());
        assertThat(conta("select count(*) from cards where id = '%s'".formatted(a))).isEqualTo(1);
        // lista vazia: recusa
        mvc.perform(json(post("/api/cards/apagar"), "{\"ids\":[]}").with(como(CAIO)))
                .andExpect(status().isBadRequest());

        mvc.perform(json(post("/api/cards/apagar"), "{\"ids\":[\"%s\",\"%s\"]}".formatted(a, b)).with(como(CAIO)))
                .andExpect(status().isNoContent());
        assertThat(conta("select count(*) from cards where id in ('%s', '%s')".formatted(a, b))).isZero();
        assertThat(conta("select count(*) from cards where id in ('%s', '%s')".formatted(fica, daDuda))).isEqualTo(2);
    }

    @Test
    void grupoDefineOsCardsEApagarSoTiraOsCardsDoGrupo() throws Exception {
        String grupo = criar(CAIO, "/api/grupos", "{\"name\":\"CEG\",\"purchase_type\":\"ceg\",\"origin\":\"internacional\"}");
        String a = criar(CAIO, "/api/cards", "{\"name\":\"A\"}");
        String b = criar(CAIO, "/api/cards", "{\"name\":\"B\"}");
        String wish = criar(CAIO, "/api/cards", "{\"name\":\"W\",\"kind\":\"wishlist\"}");

        mvc.perform(json(put("/api/grupos/" + grupo + "/cards"), "{\"ids\":[\"%s\",\"%s\"]}".formatted(a, b)).with(como(CAIO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));
        mvc.perform(json(put("/api/grupos/" + grupo + "/cards"), "{\"ids\":[\"%s\"]}".formatted(a)).with(como(CAIO)))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(a));
        mvc.perform(json(put("/api/grupos/" + grupo + "/cards"), "{\"ids\":[\"%s\"]}".formatted(wish)).with(como(CAIO)))
                .andExpect(status().isBadRequest());
        mvc.perform(json(patch("/api/grupos/" + grupo), "{\"paid_tax\":true,\"import_tax\":6.5}").with(como(CAIO)))
                .andExpect(jsonPath("$.paid_tax").value(true))
                .andExpect(jsonPath("$.import_tax").value(6.50));

        mvc.perform(delete("/api/grupos/" + grupo).with(como(CAIO))).andExpect(status().isNoContent());
        assertThat(conta("select count(*) from cards where id = '%s' and group_id is null".formatted(a))).isEqualTo(1);
    }

    @Test
    void pastasEmOrdemEApagarSoTiraOsCardsDaPasta() throws Exception {
        String p1 = criar(CAIO, "/api/pastas", "{\"name\":\"Quero muito\",\"scope\":\"wishlist\"}");
        String p2 = criar(CAIO, "/api/pastas", "{\"name\":\"Depois\",\"scope\":\"wishlist\"}");
        String card = criar(CAIO, "/api/cards", "{\"name\":\"W\",\"kind\":\"wishlist\",\"folder_id\":\"%s\"}".formatted(p2));

        mvc.perform(get("/api/pastas?scope=wishlist").with(como(CAIO)))
                .andExpect(jsonPath("$[0].id").value(p1))
                .andExpect(jsonPath("$[1].id").value(p2))
                .andExpect(jsonPath("$[1].position").value(2));
        mvc.perform(json(patch("/api/pastas/" + p2), "{\"name\":\"Renomeada\",\"position\":0}").with(como(CAIO)))
                .andExpect(jsonPath("$.name").value("Renomeada"));
        mvc.perform(get("/api/pastas?scope=wishlist").with(como(CAIO))).andExpect(jsonPath("$[0].id").value(p2));

        mvc.perform(delete("/api/pastas/" + p2).with(como(DUDA))).andExpect(status().isNotFound());
        mvc.perform(delete("/api/pastas/" + p2).with(como(CAIO))).andExpect(status().isNoContent());
        assertThat(conta("select count(*) from cards where id = '%s' and folder_id is null".formatted(card))).isEqualTo(1);
    }

    @Test
    void colecaoTrazTudoNumaChamadaSo() throws Exception {
        criar(DUDA, "/api/cards", "{\"name\":\"Coleção da Duda\"}");
        mvc.perform(get("/api/colecao").with(como(DUDA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cards").isArray())
                .andExpect(jsonPath("$.grupos").isArray())
                .andExpect(jsonPath("$.pastas").isArray())
                .andExpect(jsonPath("$.arquivado.total").value(0))
                .andExpect(jsonPath("$.cards[?(@.user_id != '%s')]".formatted(DUDA)).isEmpty());
    }

    @Test
    void semLoginNaoEntra() throws Exception {
        mvc.perform(get("/api/colecao")).andExpect(status().isUnauthorized());
        mvc.perform(json(post("/api/cards"), "{\"name\":\"X\"}")).andExpect(status().isUnauthorized());
    }
}
