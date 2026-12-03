package com.popcollection.api.entrada;

import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.popcollection.api.auth.AuthAdminClient.Sessao;
import com.popcollection.api.config.LimiteDeChamadas;
import com.popcollection.api.profile.PerfilRespostas.Disponivel;

/** As duas rotas sem login: entrar pelo @username e, no cadastro, conferir se um @username está livre. */
@RestController
@Tag(name = "Entrar", description = "Login pelo @username e conferência do @username no cadastro (sem login)")
public class EntradaController {

    private final EntradaService service;

    public EntradaController(EntradaService service) {
        this.service = service;
    }

    @PostMapping("/api/publico/entrar")
    @Operation(summary = "Entra pelo @username e senha",
            description = "Corpo: {\"usuario\": \"...\", \"senha\": \"...\"}. Devolve access_token e refresh_token "
                    + "para o site abrir a sessão do Supabase. 401 \"Usuário ou senha incorretos\" tanto para usuário "
                    + "que não existe quanto para senha errada; 403 se o e-mail ainda não foi confirmado; 429 com "
                    + "tentativas demais (10 por minuto por IP; 5 senhas erradas seguidas travam o @username por 15 minutos).")
    public Sessao entrar(@RequestBody Map<String, Object> dados, HttpServletRequest req) {
        return service.entrar(texto(dados.get("usuario")), texto(dados.get("senha")), LimiteDeChamadas.ip(req));
    }

    @GetMapping("/api/publico/usuario-disponivel")
    @Operation(summary = "Confere se um @username está livre, no cadastro")
    public Disponivel disponivel(@RequestParam String username) {
        return service.disponivel(username);
    }

    private static String texto(Object v) {
        return v instanceof String s ? s : null;
    }
}
