package com.popcollection.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.popcollection.api.auth.AuthAdminClient;
import com.popcollection.api.auth.ContaIndisponivel;
import com.popcollection.api.foto.FotosIndisponiveis;
import com.popcollection.api.foto.StorageClient;

/**
 * Baixar os próprios dados e excluir a conta, com o banco de verdade. O login (Auth) e o Storage
 * do Supabase são simulados; a exclusão no Auth é imitada apagando a linha de auth.users, e o resto
 * some pelas regras "on delete cascade" do schema.sql, como no Supabase.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ContaIntegracaoTest extends BancoDeTeste {

    static final UUID LIA = UUID.fromString("c0000000-0000-0000-0000-000000000001");
    static final UUID MIA = UUID.fromString("c0000000-0000-0000-0000-000000000002");
    static final UUID NINA = UUID.fromString("c0000000-0000-0000-0000-000000000003");
    static final UUID OLGA = UUID.fromString("c0000000-0000-0000-0000-000000000004");

    @Autowired
    MockMvc mvc;

    @MockitoBean
    StorageClient storage;

    @MockitoBean
    AuthAdminClient auth;

    @BeforeAll
    static void contas() throws Exception {
        sql("""
                insert into auth.users (id, email) values ('%1$s', 'lia@exemplo.com'), ('%2$s', 'mia@exemplo.com'),
                  ('%3$s', 'nina@exemplo.com'), ('%4$s', 'olga@exemplo.com') on conflict do nothing;
                insert into public.card_groups (id, user_id, name, purchase_type, origin, shipping, shipping_to_gom, import_tax, paid_shipping)
                values ('c1000000-0000-0000-0000-000000000001', '%1$s', 'Pedido da Coreia', 'ceg', 'internacional', 30, 12.5, 40, true);
                insert into public.folders (id, user_id, name, scope)
                values ('c2000000-0000-0000-0000-000000000001', '%1$s', 'Favoritos', 'binder');
                insert into public.cards (user_id, kind, name, artist, seller, purchase_type, origin, price, paid_price,
                                          arrived, arrived_at, gift, group_id, folder_id, purchased_on, created_at)
                values ('%1$s', 'compra', 'Karina; Armageddon', 'aespa', 'Loja "K"', 'ceg', 'internacional', 45.9, true,
                        true, '2026-03-10 02:00:00+00', false, 'c1000000-0000-0000-0000-000000000001',
                        'c2000000-0000-0000-0000-000000000001', '2026-02-01', '2026-02-01 12:00:00+00');
                insert into public.cards (user_id, kind, name, artist, in_binder, created_at)
                values ('%1$s', 'binder', '=HYPERLINK("x")', 'IVE', true, '2026-01-05 12:00:00+00');
                insert into public.cards (user_id, kind, name, artist, in_binder, wished_at, created_at)
                values ('%1$s', 'wishlist', 'Wonyoung', 'IVE', false, '2026-04-01 12:00:00+00', '2026-04-01 12:00:00+00');
                insert into public.cards (user_id, kind, name, price) values ('%2$s', 'compra', 'card da Mia', 10);
                """.formatted(LIA, MIA, NINA, OLGA));
    }

    @BeforeEach
    void ligado() {
        when(auth.configurado()).thenReturn(true);
        when(storage.configurado()).thenReturn(true);
    }

    @Test
    void planilhaTemSoOsDadosDaPessoaNoFormatoDoExcelEmPortugues() throws Exception {
        byte[] corpo = mvc.perform(get("/api/me/dados.csv").with(como(LIA)))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "text/csv;charset=UTF-8"))
                .andExpect(header().string("Content-Disposition",
                        org.hamcrest.Matchers.matchesPattern("attachment; filename=\"pop-collection-meus-dados-\\d{4}-\\d{2}-\\d{2}\\.csv\"")))
                .andReturn().getResponse().getContentAsByteArray();
        String csv = new String(corpo, StandardCharsets.UTF_8);
        List<String> linhas = List.of(csv.substring(1).split("\r\n"));

        assertThat(csv).startsWith("﻿Tipo;Nome;Artista;Vendedor;Categoria;Origem;Preço;");
        assertThat(linhas).hasSize(5);
        assertThat(linhas.get(1)).isEqualTo(
                "Compra;\"Karina; Armageddon\";aespa;\"Loja \"\"K\"\"\";CEG;Internacional;45,90;0,00;0,00;0,00;"
                        + "Sim;Não;Não;Não;Não;Sim;09/03/2026;01/02/2026;;;Pedido da Coreia;Favoritos;Sim;01/02/2026");
        // um nome que parece fórmula ganha um ' na frente, para o Excel não executar nada
        assertThat(linhas.get(2)).startsWith("Binder;\"'=HYPERLINK(\"\"x\"\")\";IVE;;;;;;;;;;;;;;;;;;;;Sim;05/01/2026");
        assertThat(linhas.get(3)).isEqualTo("Wishlist;Wonyoung;IVE;;;;;;;;;;;;;;;;;01/04/2026;;;;01/04/2026");
        assertThat(linhas.get(4)).startsWith("Grupo (fretes e taxa);Pedido da Coreia;;;CEG;Internacional;0,00;30,00;12,50;40,00;;Sim;Não;Não;");
        assertThat(csv).doesNotContain("card da Mia");
    }

    @Test
    void planilhaDeQuemNaoTemNadaSoTemOCabecalho() throws Exception {
        String csv = mvc.perform(get("/api/me/dados.csv").with(como(UUID.randomUUID())))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(csv.split("\r\n")).hasSize(1);
    }

    @Test
    void excluirSemDigitarExcluirNaoApagaNada() throws Exception {
        mvc.perform(delete("/api/me").with(como(MIA)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.confirmacao").value("Digite EXCLUIR para confirmar."));
        mvc.perform(delete("/api/me").contentType(MediaType.APPLICATION_JSON).content("{\"confirmacao\":\"excluir\"}").with(como(MIA)))
                .andExpect(status().isBadRequest());

        verify(auth, never()).apagarUsuario(any());
        verify(storage, never()).apagar(anyCollection());
        assertThat(conta("select count(*) from public.cards where user_id = '" + MIA + "'")).isEqualTo(1);
    }

    @Test
    void excluirSemAChaveSecretaDa503ENaoApagaNada() throws Exception {
        when(auth.configurado()).thenReturn(false);

        mvc.perform(excluir().with(como(MIA)))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.title").value("Conta indisponível"));

        verify(storage, never()).listar(anyString());
        assertThat(conta("select count(*) from auth.users where id = '" + MIA + "'")).isEqualTo(1);
    }

    @Test
    void seOLoginNaoRespondeAsFotosFicam() throws Exception {
        when(storage.listar(anyString())).thenReturn(List.of());
        doThrow(new ContaIndisponivel("O login do Supabase não respondeu. Tente de novo.")).when(auth).apagarUsuario(MIA);

        mvc.perform(excluir().with(como(MIA))).andExpect(status().isServiceUnavailable());

        verify(storage, never()).apagar(anyCollection());
    }

    @Test
    void excluirApagaAContaOsDadosEAsFotosEDeixaOsOutrosEmPaz() throws Exception {
        sql("""
                insert into public.profiles (id, username, display_name, avatar_path)
                values ('%1$s', 'nina.sai', 'Nina', '%1$s/perfil/eu.jpg'), ('%2$s', 'olga.fica', 'Olga', null);
                insert into public.card_groups (user_id, name) values ('%1$s', 'Grupo da Nina');
                insert into public.folders (user_id, name, scope, cover_path) values ('%1$s', 'Pasta', 'binder', '%1$s/pastas/c.jpg');
                insert into public.cards (user_id, kind, name, image_path) values ('%1$s', 'binder', 'card', '%1$s/a.jpg');
                insert into public.cards (user_id, kind, name) values ('%2$s', 'binder', 'card da Olga');
                insert into public.follows (follower_id, following_id) values ('%1$s', '%2$s'), ('%2$s', '%1$s');
                insert into public.stats (user_id, archived_total, archived_count) values ('%1$s', 10, 1);
                """.formatted(NINA, OLGA));
        when(storage.listar(NINA + "/")).thenReturn(List.of(NINA + "/a.jpg", NINA + "/envio-perdido.jpg"));
        when(storage.listar(NINA + "/pastas/")).thenReturn(List.of(NINA + "/pastas/c.jpg"));
        when(storage.listar(NINA + "/perfil/")).thenReturn(List.of(NINA + "/perfil/eu.jpg"));
        // o Auth do Supabase apaga a linha de auth.users; o resto vai junto pelo banco
        doAnswer(inv -> {
            sql("delete from auth.users where id = '" + inv.getArgument(0) + "'");
            return null;
        }).when(auth).apagarUsuario(NINA);

        mvc.perform(excluir().with(como(NINA))).andExpect(status().isNoContent());

        for (String tabela : List.of("auth.users where id", "public.profiles where id", "public.cards where user_id",
                "public.card_groups where user_id", "public.folders where user_id", "public.stats where user_id",
                "public.follows where follower_id", "public.follows where following_id",
                "public.notifications where user_id", "public.notifications where actor_id")) {
            assertThat(conta("select count(*) from " + tabela + " = '" + NINA + "'")).as(tabela).isZero();
        }
        assertThat(conta("select count(*) from public.profiles where id = '" + OLGA + "'")).isEqualTo(1);
        assertThat(conta("select count(*) from public.cards where user_id = '" + OLGA + "'")).isEqualTo(1);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Collection<String>> apagadas = ArgumentCaptor.forClass(Collection.class);
        verify(storage).apagar(apagadas.capture());
        assertThat(apagadas.getValue()).containsExactlyInAnyOrder(NINA + "/a.jpg", NINA + "/envio-perdido.jpg",
                NINA + "/pastas/c.jpg", NINA + "/perfil/eu.jpg");
    }

    @Test
    void seOStorageFalhaNoFimAContaContinuaExcluida() throws Exception {
        UUID pia = UUID.randomUUID();
        sql("insert into auth.users (id, email) values ('" + pia + "', 'pia@exemplo.com')");
        when(storage.listar(anyString())).thenReturn(List.of(pia + "/a.jpg"));
        doAnswer(inv -> {
            sql("delete from auth.users where id = '" + inv.getArgument(0) + "'");
            return null;
        }).when(auth).apagarUsuario(pia);
        doThrow(new FotosIndisponiveis("fora do ar")).when(storage).apagar(anyCollection());

        mvc.perform(excluir().with(como(pia))).andExpect(status().isNoContent());

        assertThat(conta("select count(*) from auth.users where id = '" + pia + "'")).isZero();
    }

    static org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder excluir() {
        return delete("/api/me").contentType(MediaType.APPLICATION_JSON).content("{\"confirmacao\":\"EXCLUIR\"}");
    }

    static RequestPostProcessor como(UUID quem) {
        return jwt().jwt(j -> j.subject(quem.toString()));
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
}
