package com.popcollection.api.group;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.card.CardResposta;
import com.popcollection.api.card.CardService;

@RestController
@RequestMapping("/api/grupos")
@Tag(name = "Grupos", description = "Pedidos com vários cards: fretes e taxa contam uma vez só")
public class GrupoController {

    private final GrupoService service;
    private final CardService cards;

    public GrupoController(GrupoService service, CardService cards) {
        this.service = service;
        this.cards = cards;
    }

    @GetMapping
    @Operation(summary = "Lista os meus grupos, mais recentes primeiro")
    public List<GrupoResposta> listar(@AuthenticationPrincipal Jwt jwt) {
        return service.listar(UsuarioLogado.de(jwt));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Cria um grupo", description = "Campos: name (obrigatório), purchase_type, origin, shipping, "
            + "shipping_to_gom, import_tax e os paid_* de cada um.")
    public GrupoResposta criar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> grupo) {
        return service.criar(UsuarioLogado.de(jwt), grupo);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Edita um grupo (só os campos enviados mudam)")
    public GrupoResposta alterar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @RequestBody Map<String, Object> alteracao) {
        return service.alterar(UsuarioLogado.de(jwt), id, alteracao);
    }

    @PutMapping("/{id}/cards")
    @Operation(summary = "Define quais cards estão no grupo", description = "Os que não estão na lista saem do grupo.")
    public List<CardResposta> definirCards(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @RequestBody CardsDoGrupo pedido) {
        return cards.definirGrupo(UsuarioLogado.de(jwt), id, pedido.ids());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Apaga o grupo; os cards continuam, só ficam sem grupo")
    public void apagar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.apagar(UsuarioLogado.de(jwt), id);
    }

    public record CardsDoGrupo(List<UUID> ids) {
    }
}
