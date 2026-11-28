package com.popcollection.api.folder;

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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.popcollection.api.auth.UsuarioLogado;

@RestController
@RequestMapping("/api/pastas")
@Tag(name = "Pastas", description = "Pastas do Binder e da Wishlist")
public class PastaController {

    private final PastaService service;

    public PastaController(PastaService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "Lista as minhas pastas na ordem escolhida", description = "scope=binder ou scope=wishlist filtra.")
    public List<PastaResposta> listar(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) String scope) {
        return service.listar(UsuarioLogado.de(jwt), scope);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Cria uma pasta", description = "Campos: name (obrigatório), scope, cover_path, position.")
    public PastaResposta criar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> pasta) {
        return service.criar(UsuarioLogado.de(jwt), pasta);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Edita uma pasta (nome, capa, ordem)")
    public PastaResposta alterar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
            @RequestBody Map<String, Object> alteracao) {
        return service.alterar(UsuarioLogado.de(jwt), id, alteracao);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Apaga a pasta; os cards dela continuam, só ficam sem pasta")
    public void apagar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.apagar(UsuarioLogado.de(jwt), id);
    }
}
