package com.popcollection.api.config;

import java.io.IOException;
import java.util.UUID;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

import com.popcollection.api.auth.LoginEmDuasEtapas;
import com.popcollection.api.common.LogDeSeguranca;

/**
 * Login em duas etapas de verdade: quem ligou o 2FA só usa a API depois de digitar o código.
 * O Supabase marca no token quanto a pessoa já provou: {@code aal1} (só a senha) ou {@code aal2} (senha + código).
 * Token {@code aal1} de uma conta com 2FA recebe 403 com {@code "codigo":"2fa-pendente"}, e o site pede o código.
 * Sem isso, quem descobrisse a senha pularia a tela do código chamando a API direto.
 */
class CodigoPendente extends OncePerRequestFilter {

    static final String MENSAGEM = "Digite o código do app autenticador para continuar.";
    private static final String CORPO = """
            {"type":"about:blank","title":"Falta o código","status":403,"detail":"%s","codigo":"2fa-pendente"}""".formatted(MENSAGEM);
    private static final String ERRO = """
            {"type":"about:blank","title":"Indisponível","status":503,"detail":"Não consegui conferir o login agora. Tente de novo."}""";

    private final LoginEmDuasEtapas duasEtapas;

    CodigoPendente(LoginEmDuasEtapas duasEtapas) {
        this.duasEtapas = duasEtapas;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken jwt && !"aal2".equals(jwt.getToken().getClaimAsString("aal"))) {
            String conta = jwt.getToken().getSubject();
            UUID id = comoUuid(conta);
            boolean ligado;
            try {
                // o "sub" do Supabase é sempre o id da conta; sem id, não há 2FA para conferir
                ligado = id != null && duasEtapas.ligado(id);
            } catch (RuntimeException e) {
                // sem saber, não deixa passar
                logger.error("Não consegui conferir o 2FA da conta", e);
                responder(res, 503, ERRO);
                return;
            }
            if (ligado) {
                LogDeSeguranca.registrar("2fa-pendente", "conta=" + conta);
                responder(res, 403, CORPO);
                return;
            }
        }
        chain.doFilter(req, res);
    }

    private static UUID comoUuid(String texto) {
        try {
            return UUID.fromString(texto);
        } catch (IllegalArgumentException | NullPointerException e) {
            return null;
        }
    }

    private static void responder(HttpServletResponse res, int status, String corpo) throws IOException {
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        res.setCharacterEncoding("UTF-8");
        res.getWriter().write(corpo);
    }
}
