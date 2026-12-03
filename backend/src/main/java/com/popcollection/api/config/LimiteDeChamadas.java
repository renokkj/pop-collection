package com.popcollection.api.config;

import java.io.IOException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

import com.popcollection.api.common.LogDeSeguranca;

/**
 * Limite de chamadas por minuto, para ninguém (nem um script com o token de alguém) derrubar a API
 * ou gastar a cota grátis do Supabase. Conta por conta logada (o "sub" do token) e, sem login, por IP.
 * Estourou: responde 429 com {@code Retry-After} (segundos até o próximo minuto) e uma mensagem em português.
 *
 * <p>Os contadores ficam na memória: a API roda numa máquina só, e um reinício zerar tudo não tem problema.
 * Cada contador vale para o minuto do relógio (00 a 59 s); no minuto seguinte começa de novo.
 */
public class LimiteDeChamadas extends OncePerRequestFilter {

    static final String MENSAGEM = "Muitas chamadas seguidas. Espere alguns segundos e tente de novo.";
    private static final String CORPO = """
            {"type":"about:blank","title":"Muitas chamadas","status":429,"detail":"%s"}""".formatted(MENSAGEM);
    /** acima disso, os contadores de minutos que já passaram são jogados fora */
    private static final int LIMPAR_ACIMA_DE = 5_000;

    private final LimiteProperties limite;
    private final Clock relogio;
    private final Map<String, Contador> contadores = new ConcurrentHashMap<>();

    public LimiteDeChamadas(LimiteProperties limite, Clock relogio) {
        this.limite = limite;
        this.relogio = relogio;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if ("OPTIONS".equals(req.getMethod())) {
            chain.doFilter(req, res);
            return;
        }
        long agora = relogio.millis();
        long minuto = agora / 60_000;
        for (Regra r : regras(req)) {
            if (!cabe(r, minuto)) {
                recusar(res, agora);
                return;
            }
        }
        chain.doFilter(req, res);
    }

    private List<Regra> regras(HttpServletRequest req) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        List<Regra> regras = new ArrayList<>(2);
        if (auth instanceof JwtAuthenticationToken jwt) {
            String conta = jwt.getToken().getSubject();
            regras.add(new Regra("conta:" + conta, limite.porMinuto()));
            if (envioDeFoto(req)) {
                regras.add(new Regra("fotos:" + conta, limite.fotosPorMinuto()));
            } else if (grava(req.getMethod())) {
                regras.add(new Regra("gravacoes:" + conta, limite.gravacoesPorMinuto()));
            }
        } else {
            regras.add(new Regra("ip:" + ip(req), limite.publicoPorMinuto()));
        }
        return regras;
    }

    private boolean cabe(Regra r, long minuto) {
        if (contadores.size() > LIMPAR_ACIMA_DE) {
            contadores.values().removeIf(c -> c.minuto < minuto);
        }
        Contador c = contadores.compute(r.chave(), (k, atual) ->
                atual == null || atual.minuto != minuto ? new Contador(minuto, 1) : new Contador(minuto, atual.usadas + 1));
        if (c.usadas == r.maximo() + 1) {
            // só a primeira recusa do minuto vai para o log
            LogDeSeguranca.registrar("limite", r.chave());
        }
        return c.usadas <= r.maximo();
    }

    private void recusar(HttpServletResponse res, long agora) throws IOException {
        long segundos = Math.max(1, (60_000 - agora % 60_000 + 999) / 1000);
        res.setStatus(429);
        res.setHeader(HttpHeaders.RETRY_AFTER, Long.toString(segundos));
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        res.setCharacterEncoding("UTF-8");
        res.getWriter().write(CORPO);
    }

    private static boolean envioDeFoto(HttpServletRequest req) {
        return "POST".equals(req.getMethod()) && "/api/fotos/envio".equals(req.getRequestURI());
    }

    private static boolean grava(String metodo) {
        return switch (metodo) {
            case "POST", "PUT", "PATCH", "DELETE" -> true;
            default -> false;
        };
    }

    /**
     * IP de quem chamou. No Render a chamada passa pelo Cloudflare, que põe o IP verdadeiro em
     * {@code CF-Connecting-IP} (e troca qualquer valor que a pessoa tenha mandado nesse cabeçalho).
     * O X-Forwarded-For não serve: quem chama pode escrever o que quiser no começo dele.
     * Sem Cloudflare (no computador e nos testes), vale o endereço da conexão.
     */
    public static String ip(HttpServletRequest req) {
        String cloudflare = req.getHeader("CF-Connecting-IP");
        if (cloudflare != null && !cloudflare.isBlank()) {
            return cloudflare.trim();
        }
        return req.getRemoteAddr();
    }

    private record Regra(String chave, int maximo) {
    }

    private record Contador(long minuto, int usadas) {
    }
}
