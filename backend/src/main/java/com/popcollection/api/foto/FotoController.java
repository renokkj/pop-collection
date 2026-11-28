package com.popcollection.api.foto;

import java.util.List;
import java.util.Map;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.popcollection.api.auth.UsuarioLogado;

@RestController
@RequestMapping("/api/fotos")
@Tag(name = "Fotos", description = "Envio, links e limpeza das fotos no Storage do Supabase")
public class FotoController {

    private final FotoService service;

    public FotoController(FotoService service) {
        this.service = service;
    }

    @PostMapping("/envio")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Reserva um lugar para uma foto nova",
            description = "tipo: card, pasta ou perfil. Devolve o caminho e um token de envio assinado (vale 2 horas); "
                    + "o site manda o arquivo direto ao Storage com uploadToSignedUrl e depois salva o caminho no card.")
    public FotoService.EnvioAssinado envio(@AuthenticationPrincipal Jwt jwt, @RequestBody PedidoDeEnvio pedido) {
        return service.prepararEnvio(UsuarioLogado.de(jwt), pedido.tipo());
    }

    @PostMapping("/links")
    @Operation(summary = "Links assinados para ver fotos",
            description = "Só voltam as fotos que você pode ver: as suas e as que estão visíveis num perfil. "
                    + "segundos é opcional (padrão 6 horas).")
    public Links links(@AuthenticationPrincipal Jwt jwt, @RequestBody PedidoDeLinks pedido) {
        return new Links(service.links(UsuarioLogado.de(jwt), pedido.paths(), pedido.segundos()));
    }

    @DeleteMapping
    @Operation(summary = "Apaga fotos suas que não estão em uso",
            description = "Fotos ainda ligadas a um card, pasta ou perfil não são apagadas. "
                    + "Ao apagar um card ou trocar uma foto, a API já limpa sozinha.")
    public Apagadas apagar(@AuthenticationPrincipal Jwt jwt, @RequestBody PedidoParaApagar pedido) {
        return new Apagadas(service.apagar(UsuarioLogado.de(jwt), pedido.paths()));
    }

    public record PedidoDeEnvio(String tipo) {
    }

    public record PedidoDeLinks(List<String> paths, Integer segundos) {
    }

    public record PedidoParaApagar(List<String> paths) {
    }

    public record Links(Map<String, String> links) {
    }

    public record Apagadas(int apagadas) {
    }
}
