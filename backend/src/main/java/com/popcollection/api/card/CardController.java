package com.popcollection.api.card;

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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.popcollection.api.auth.UsuarioLogado;

@RestController
@RequestMapping("/api/cards")
@Tag(name = "Cards", description = "Compras, Binder e Wishlist da pessoa logada")
public class CardController {

    private final CardService service;

    public CardController(CardService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Lista os meus cards, mais recentes primeiro")
    public List<CardResposta> listar(@AuthenticationPrincipal Jwt jwt) {
        return service.listar(UsuarioLogado.de(jwt));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Cadastra um card", description = "Campos com os mesmos nomes da tabela: name, kind, price, "
            + "purchase_type, origin, group_id, folder_id, image_path, purchased_on... Só name é obrigatório.")
    public CardResposta cadastrar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> card) {
        return service.cadastrar(UsuarioLogado.de(jwt), List.of(card)).getFirst();
    }

    @PostMapping("/lote")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Cadastra vários cards de uma vez (até 100): ou entram todos, ou nenhum")
    public List<CardResposta> cadastrarVarios(@AuthenticationPrincipal Jwt jwt,
            @RequestBody List<Map<String, Object>> cards) {
        return service.cadastrar(UsuarioLogado.de(jwt), cards);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Edita um card", description = "Só os campos enviados mudam; null apaga o campo (ex.: group_id).")
    public CardResposta alterar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @RequestBody Map<String, Object> alteracao) {
        return service.alterar(UsuarioLogado.de(jwt), id, alteracao);
    }

    @PatchMapping
    @Operation(summary = "Faz a mesma alteração em vários cards (ex.: \"Todos chegaram\")")
    public List<CardResposta> alterarVarios(@AuthenticationPrincipal Jwt jwt, @RequestBody AlteracaoEmLote pedido) {
        return service.alterarVarios(UsuarioLogado.de(jwt), pedido.ids(), pedido.alteracao());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Apaga um card")
    public void apagar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.apagar(UsuarioLogado.de(jwt), id);
    }

    @PostMapping("/apagar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Apaga vários cards de uma vez", description = "Corpo: {\"ids\": [...]}, de 1 a "
            + CardService.MAXIMO_POR_VEZ + ". Ou apaga todos, ou nenhum (404 se algum não for seu). "
            + "As fotos que ninguém mais usa saem do Storage.")
    public void apagarVarios(@AuthenticationPrincipal Jwt jwt, @RequestBody Ids pedido) {
        service.apagarVarios(UsuarioLogado.de(jwt), pedido.ids());
    }

    /** Os cards a apagar. */
    public record Ids(List<UUID> ids) {
    }

    /** Os cards a mudar e os campos que mudam em todos eles. */
    public record AlteracaoEmLote(List<UUID> ids, Map<String, Object> alteracao) {
    }
}
