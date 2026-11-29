package com.popcollection.api.finance;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.Named;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import com.popcollection.api.finance.FinanceiroResumo.Arquivado;

/**
 * Os mesmos casos que o site testa em testes/contas.test.mjs (arquivo testes/casos-financeiro.json).
 * Se a regra de dinheiro mudar só de um lado, um dos dois testes falha.
 */
class CasosFinanceirosTest {

    static Stream<Named<JsonNode>> casos() throws IOException {
        JsonNode raiz = JsonMapper.builder().build()
                .readTree(Files.readString(Path.of("../testes/casos-financeiro.json"), StandardCharsets.UTF_8));
        List<Named<JsonNode>> lista = new ArrayList<>();
        raiz.get("casos").forEach(c -> lista.add(Named.of(c.get("nome").asString(), c)));
        return lista.stream();
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("casos")
    void mesmoResultadoQueOSite(JsonNode caso) {
        List<CompraCard> cards = new ArrayList<>();
        caso.path("cards").forEach(c -> cards.add(new CompraCard(
                valor(c, "price"), sim(c, "paid_price"), sim(c, "gift"), sim(c, "arrived"),
                c.has("purchased_on") ? LocalDate.parse(c.get("purchased_on").asString()) : null,
                fretes(c), c.has("group_id") ? id(c.get("group_id").asString()) : null)));
        List<CompraGrupo> grupos = new ArrayList<>();
        caso.path("grupos").forEach(g -> grupos.add(new CompraGrupo(id(g.get("id").asString()), fretes(g),
                g.has("created_at") ? OffsetDateTime.parse(g.get("created_at").asString()).toLocalDate() : null)));
        JsonNode arq = caso.path("arquivado");
        Arquivado arquivado = new Arquivado(arq.has("total") ? valor(arq, "total") : null, arq.path("cards").asInt(0));

        FinanceiroResumo r = CalculadoraFinanceira.resumo(cards, grupos, arquivado);

        JsonNode e = caso.get("esperado");
        assertThat(r.totalInvestido()).as("total investido").isEqualByComparingTo(valor(e, "totalInvestido"));
        assertThat(r.jaPago()).as("já pago").isEqualByComparingTo(valor(e, "jaPago"));
        assertThat(r.faltaPagar()).as("falta pagar").isEqualByComparingTo(valor(e, "faltaPagar"));
        assertThat(r.comprasEmAberto()).as("compras em aberto").isEqualTo(e.get("comprasEmAberto").asInt());
        assertThat(r.comprasQuitadas()).as("compras quitadas").isEqualTo(e.get("comprasQuitadas").asInt());
        assertThat(r.cards()).as("cards").isEqualTo(e.get("cards").asInt());
    }

    private static Fretes fretes(JsonNode n) {
        return new Fretes(n.path("purchase_type").asString("individual"), n.path("origin").asString("nacional"),
                valor(n, "shipping"), valor(n, "shipping_to_gom"), valor(n, "import_tax"),
                sim(n, "paid_shipping"), sim(n, "paid_shipping_to_gom"), sim(n, "paid_tax"));
    }

    /** Os casos usam ids curtos ("g1"); aqui viram UUIDs, sempre os mesmos para o mesmo texto. */
    private static UUID id(String s) {
        return UUID.nameUUIDFromBytes(s.getBytes(StandardCharsets.UTF_8));
    }

    private static BigDecimal valor(JsonNode n, String campo) {
        return n.has(campo) ? new BigDecimal(n.get(campo).asString()) : BigDecimal.ZERO;
    }

    private static boolean sim(JsonNode n, String campo) {
        return n.path(campo).asBoolean(false);
    }
}
