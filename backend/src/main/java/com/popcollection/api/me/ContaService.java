package com.popcollection.api.me;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.popcollection.api.auth.AuthAdminClient;
import com.popcollection.api.auth.ContaIndisponivel;
import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.common.LogDeSeguranca;
import com.popcollection.api.common.DadosInvalidos;
import com.popcollection.api.config.ClockConfig;
import com.popcollection.api.foto.FotoService;
import com.popcollection.api.foto.FotosIndisponiveis;

/** Os dados da própria pessoa: baixar tudo numa planilha e excluir a conta (LGPD). */
@Service
public class ContaService {

    /** O que a pessoa precisa digitar para confirmar a exclusão. */
    public static final String CONFIRMACAO = "EXCLUIR";

    static final List<String> COLUNAS = List.of(
            "Tipo", "Nome", "Artista", "Vendedor", "Categoria", "Origem",
            "Preço", "Frete", "Frete até o GOM", "Taxa de importação",
            "Preço pago", "Frete pago", "Frete até o GOM pago", "Taxa paga",
            "Presente", "Chegou", "Chegou em", "Data da compra", "Previsão de chegada",
            "Na Wishlist desde", "Grupo", "Pasta", "No Binder", "Cadastrado em");

    private static final String CARDS = """
            select c.kind, c.name, c.artist, c.seller, c.purchase_type, c.origin,
                   c.price, c.shipping, c.shipping_to_gom, c.import_tax,
                   c.paid_price, c.paid_shipping, c.paid_shipping_to_gom, c.paid_tax,
                   c.gift, c.arrived, c.arrived_at, c.purchased_on, c.expected_on, c.wished_at,
                   g.name as grupo, f.name as pasta, c.in_binder, c.created_at
              from public.cards c
              left join public.card_groups g on g.id = c.group_id
              left join public.folders f on f.id = c.folder_id
             where c.user_id = :eu
             order by case c.kind when 'compra' then 0 when 'binder' then 1 else 2 end,
                      c.purchased_on nulls last, c.created_at, c.id
            """;

    private static final String GRUPOS = """
            select name, purchase_type, origin, shipping, shipping_to_gom, import_tax,
                   paid_shipping, paid_shipping_to_gom, paid_tax, created_at
              from public.card_groups
             where user_id = :eu
             order by created_at, id
            """;

    private static final Logger log = LoggerFactory.getLogger(ContaService.class);

    private final NamedParameterJdbcTemplate jdbc;
    private final FotoService fotos;
    private final AuthAdminClient auth;

    public ContaService(NamedParameterJdbcTemplate jdbc, FotoService fotos, AuthAdminClient auth) {
        this.jdbc = jdbc;
        this.fotos = fotos;
        this.auth = auth;
    }

    /**
     * Uma linha por card (compras, Binder e Wishlist) e uma por grupo, com os fretes e a taxa
     * que o grupo divide. Somar as colunas de valores dá o total gasto.
     */
    @Transactional(readOnly = true)
    public String planilha(UsuarioLogado u) {
        Map<String, Object> eu = Map.of("eu", u.id());
        PlanilhaCsv csv = new PlanilhaCsv().linha(COLUNAS);
        jdbc.query(CARDS, eu, (ResultSet r) -> {
            csv.linha(card(r));
        });
        jdbc.query(GRUPOS, eu, (ResultSet r) -> {
            csv.linha(grupo(r));
        });
        return csv.toString();
    }

    /**
     * Exclui a conta e tudo dela. A ordem importa: primeiro a lista das fotos (enquanto a conta existe),
     * depois a conta (o banco apaga os dados junto) e por último os arquivos. Se o Storage falhar no fim,
     * a conta já foi excluída e as fotos que sobraram ficam numa pasta que ninguém mais consegue ver.
     */
    public void excluir(UsuarioLogado u, String confirmacao) {
        if (!CONFIRMACAO.equals(confirmacao)) {
            throw DadosInvalidos.campo("confirmacao", "Digite " + CONFIRMACAO + " para confirmar.");
        }
        if (!auth.configurado()) {
            throw new ContaIndisponivel("A exclusão de conta ainda não está ligada na API (falta a chave SUPABASE_SECRET_KEY).");
        }
        Set<String> paths = fotos.todasDaPessoa(u.id());
        auth.apagarUsuario(u.id());
        try {
            fotos.apagarDeVez(paths);
        } catch (FotosIndisponiveis e) {
            log.warn("Conta {} excluída, mas {} foto(s) ficaram no Storage: {}", u.id(), paths.size(), e.getMessage());
        }
        log.info("Conta {} excluída a pedido da pessoa ({} foto(s) apagadas)", u.id(), paths.size());
        LogDeSeguranca.registrar("conta-excluida", "conta=" + u.id());
    }

    private static List<String> card(ResultSet r) throws SQLException {
        String kind = r.getString("kind");
        boolean compra = "compra".equals(kind);
        List<String> l = new ArrayList<>();
        l.add(switch (kind) {
            case "compra" -> "Compra";
            case "binder" -> "Binder";
            default -> "Wishlist";
        });
        l.add(r.getString("name"));
        l.add(r.getString("artist"));
        l.add(r.getString("seller"));
        l.add(compra ? categoria(r.getString("purchase_type")) : "");
        l.add(compra ? origem(r.getString("origin")) : "");
        for (String col : List.of("price", "shipping", "shipping_to_gom", "import_tax")) {
            l.add(compra ? PlanilhaCsv.dinheiro(r.getBigDecimal(col)) : "");
        }
        for (String col : List.of("paid_price", "paid_shipping", "paid_shipping_to_gom", "paid_tax")) {
            l.add(compra ? PlanilhaCsv.simNao(r.getBoolean(col)) : "");
        }
        l.add(compra ? PlanilhaCsv.simNao(r.getBoolean("gift")) : "");
        l.add(compra ? PlanilhaCsv.simNao(r.getBoolean("arrived")) : "");
        l.add(dia(r.getObject("arrived_at", OffsetDateTime.class)));
        l.add(compra ? PlanilhaCsv.data(data(r.getDate("purchased_on"))) : "");
        l.add(compra ? PlanilhaCsv.data(data(r.getDate("expected_on"))) : "");
        l.add(dia(r.getObject("wished_at", OffsetDateTime.class)));
        l.add(r.getString("grupo"));
        l.add(r.getString("pasta"));
        l.add("wishlist".equals(kind) ? "" : PlanilhaCsv.simNao(r.getBoolean("in_binder")));
        l.add(dia(r.getObject("created_at", OffsetDateTime.class)));
        return l;
    }

    private static List<String> grupo(ResultSet r) throws SQLException {
        List<String> l = new ArrayList<>();
        l.add("Grupo (fretes e taxa)");
        l.add(r.getString("name"));
        l.add("");
        l.add("");
        l.add(categoria(r.getString("purchase_type")));
        l.add(origem(r.getString("origin")));
        l.add(PlanilhaCsv.dinheiro(BigDecimal.ZERO));
        l.add(PlanilhaCsv.dinheiro(r.getBigDecimal("shipping")));
        l.add(PlanilhaCsv.dinheiro(r.getBigDecimal("shipping_to_gom")));
        l.add(PlanilhaCsv.dinheiro(r.getBigDecimal("import_tax")));
        l.add("");
        l.add(PlanilhaCsv.simNao(r.getBoolean("paid_shipping")));
        l.add(PlanilhaCsv.simNao(r.getBoolean("paid_shipping_to_gom")));
        l.add(PlanilhaCsv.simNao(r.getBoolean("paid_tax")));
        while (l.size() < COLUNAS.size() - 1) {
            l.add("");
        }
        l.add(dia(r.getObject("created_at", OffsetDateTime.class)));
        return l;
    }

    private static String categoria(String tipo) {
        return "ceg".equals(tipo) ? "CEG" : "Individual";
    }

    private static String origem(String origem) {
        return "internacional".equals(origem) ? "Internacional" : "Nacional";
    }

    private static LocalDate data(Date d) {
        return d == null ? null : d.toLocalDate();
    }

    private static String dia(OffsetDateTime quando) {
        return quando == null ? "" : PlanilhaCsv.data(quando.atZoneSameInstant(ClockConfig.FUSO_BRASIL).toLocalDate());
    }
}
