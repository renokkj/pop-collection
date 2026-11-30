package com.popcollection.api.me;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.config.ClockConfig;

@RestController
@RequestMapping("/api/me")
@Tag(name = "Conta", description = "Quem está logado, baixar os próprios dados e excluir a conta")
public class MeController {

    private static final MediaType CSV = new MediaType("text", "csv", StandardCharsets.UTF_8);

    private final MeService service;
    private final ContaService conta;

    public MeController(MeService service, ContaService conta) {
        this.service = service;
        this.conta = conta;
    }

    @GetMapping
    @Operation(summary = "Mostra a conta logada e o perfil dela, se já existir")
    public MeResponse me(@AuthenticationPrincipal Jwt jwt) {
        return service.buscar(UsuarioLogado.de(jwt));
    }

    @GetMapping(value = "/dados.csv", produces = "text/csv")
    @Operation(summary = "Baixa todos os seus cards e grupos numa planilha (CSV do Excel em português)")
    public ResponseEntity<String> dados(@AuthenticationPrincipal Jwt jwt) {
        String nome = "pop-collection-meus-dados-" + LocalDate.now(ClockConfig.FUSO_BRASIL) + ".csv";
        return ResponseEntity.ok()
                .contentType(CSV)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(nome).build().toString())
                .body(conta.planilha(UsuarioLogado.de(jwt)));
    }

    @DeleteMapping
    @Operation(summary = "Exclui a sua conta, os seus dados e as suas fotos. Envie {\"confirmacao\": \"EXCLUIR\"}")
    public ResponseEntity<Void> excluir(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) Exclusao pedido) {
        conta.excluir(UsuarioLogado.de(jwt), pedido == null ? null : pedido.confirmacao());
        return ResponseEntity.noContent().build();
    }

    /** O corpo do pedido de exclusão. */
    public record Exclusao(String confirmacao) {
    }
}
