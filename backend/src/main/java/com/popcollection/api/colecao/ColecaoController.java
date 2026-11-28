package com.popcollection.api.colecao;

import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.card.CardResposta;
import com.popcollection.api.card.CardService;
import com.popcollection.api.folder.PastaResposta;
import com.popcollection.api.folder.PastaService;
import com.popcollection.api.group.GrupoResposta;
import com.popcollection.api.group.GrupoService;
import com.popcollection.api.stats.StatsRepository;

@RestController
@RequestMapping("/api/colecao")
@Tag(name = "Coleção", description = "Tudo o que o site precisa para abrir, numa chamada só")
public class ColecaoController {

    private final CardService cards;
    private final GrupoService grupos;
    private final PastaService pastas;
    private final StatsRepository stats;

    public ColecaoController(CardService cards, GrupoService grupos, PastaService pastas, StatsRepository stats) {
        this.cards = cards;
        this.grupos = grupos;
        this.pastas = pastas;
        this.stats = stats;
    }

    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "Meus cards, grupos, pastas e o total das coleções apagadas antes")
    public Colecao colecao(@AuthenticationPrincipal Jwt jwt) {
        UsuarioLogado u = UsuarioLogado.de(jwt);
        Arquivado arquivado = stats.findById(u.id())
                .map(s -> new Arquivado(s.getArchivedTotal(), s.getArchivedCount()))
                .orElse(new Arquivado(BigDecimal.ZERO.setScale(2), 0));
        return new Colecao(cards.listar(u), grupos.listar(u), pastas.listar(u, null), arquivado);
    }

    public record Colecao(List<CardResposta> cards, List<GrupoResposta> grupos, List<PastaResposta> pastas,
            Arquivado arquivado) {
    }

    /** O que ficou guardado de coleções apagadas antes (só o total, os cards não existem mais). */
    public record Arquivado(BigDecimal total, int cards) {
    }
}
