package com.popcollection.api.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

class LimiteDeChamadasTest {

    /** 10:00:15 em ponto: faltam 45 segundos para o próximo minuto */
    static final Instant INICIO = Instant.parse("2026-11-30T10:00:15Z");

    final RelogioDeTeste relogio = new RelogioDeTeste(INICIO);
    final LimiteDeChamadas filtro = new LimiteDeChamadas(new LimiteProperties(5, 3, 2, 4), relogio);

    @AfterEach
    void sair() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void semLoginContaPorIpEPassouDoLimiteRecebe429() throws Exception {
        for (int i = 0; i < 4; i++) {
            assertThat(chamar("GET", "/api/status", "1.1.1.1").getStatus()).isEqualTo(200);
        }
        MockHttpServletResponse res = chamar("GET", "/api/status", "1.1.1.1");

        assertThat(res.getStatus()).isEqualTo(429);
        assertThat(res.getHeader("Retry-After")).isEqualTo("45");
        assertThat(res.getContentType()).startsWith("application/problem+json");
        assertThat(res.getContentAsString())
                .contains("\"status\":429")
                .contains("\"detail\":\"" + LimiteDeChamadas.MENSAGEM + "\"");
        // outro IP tem o próprio limite
        assertThat(chamar("GET", "/api/status", "2.2.2.2").getStatus()).isEqualTo(200);
    }

    @Test
    void noMinutoSeguinteOLimiteRecomeca() throws Exception {
        for (int i = 0; i < 4; i++) {
            chamar("GET", "/api/status", "1.1.1.1");
        }
        assertThat(chamar("GET", "/api/status", "1.1.1.1").getStatus()).isEqualTo(429);

        relogio.andar(Duration.ofSeconds(45));
        assertThat(chamar("GET", "/api/status", "1.1.1.1").getStatus()).isEqualTo(200);
    }

    @Test
    void ipVemDoCloudflareENaoDoXForwardedFor() {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/status");
        req.setRemoteAddr("10.0.0.1");
        req.addHeader("X-Forwarded-For", "200.1.2.3");
        // sem Cloudflare, vale a conexão: o X-Forwarded-For quem chama inventa
        assertThat(LimiteDeChamadas.ip(req)).isEqualTo("10.0.0.1");

        req.addHeader("CF-Connecting-IP", " 189.4.5.6 ");
        assertThat(LimiteDeChamadas.ip(req)).isEqualTo("189.4.5.6");
    }

    @Test
    void trocarOXForwardedForNaoFogeDoLimite() throws Exception {
        for (int i = 0; i < 4; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/status");
            req.addHeader("CF-Connecting-IP", "189.4.5.6");
            req.addHeader("X-Forwarded-For", "1.1.1." + i);
            filtro.doFilter(req, new MockHttpServletResponse(), new MockFilterChain());
        }
        MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/status");
        req.addHeader("CF-Connecting-IP", "189.4.5.6");
        req.addHeader("X-Forwarded-For", "9.9.9.9");
        MockHttpServletResponse res = new MockHttpServletResponse();
        filtro.doFilter(req, res, new MockFilterChain());
        assertThat(res.getStatus()).isEqualTo(429);
    }

    @Test
    void contaLogadaTemLimiteTotalIndependenteDoIp() throws Exception {
        logar("luna");
        for (int i = 0; i < 5; i++) {
            assertThat(chamar("GET", "/api/cards", "1.1.1." + i).getStatus()).isEqualTo(200);
        }
        assertThat(chamar("GET", "/api/cards", "9.9.9.9").getStatus()).isEqualTo(429);

        // outra conta não é afetada
        logar("sol");
        assertThat(chamar("GET", "/api/cards", "1.1.1.1").getStatus()).isEqualTo(200);
    }

    @Test
    void gravacoesTemLimiteProprio() throws Exception {
        logar("luna");
        assertThat(chamar("POST", "/api/cards", "1.1.1.1").getStatus()).isEqualTo(200);
        assertThat(chamar("PATCH", "/api/cards/1", "1.1.1.1").getStatus()).isEqualTo(200);
        assertThat(chamar("DELETE", "/api/cards/1", "1.1.1.1").getStatus()).isEqualTo(200);
        assertThat(chamar("PUT", "/api/seguindo/1", "1.1.1.1").getStatus()).isEqualTo(429);
        // leituras ainda passam (o total é 5 e só 4 foram usadas)
        assertThat(chamar("GET", "/api/cards", "1.1.1.1").getStatus()).isEqualTo(200);
    }

    @Test
    void envioDeFotoTemLimiteProprioENaoGastaAsGravacoes() throws Exception {
        logar("luna");
        assertThat(chamar("POST", "/api/fotos/envio", "1.1.1.1").getStatus()).isEqualTo(200);
        assertThat(chamar("POST", "/api/fotos/envio", "1.1.1.1").getStatus()).isEqualTo(200);
        assertThat(chamar("POST", "/api/fotos/envio", "1.1.1.1").getStatus()).isEqualTo(429);
        assertThat(chamar("POST", "/api/cards", "1.1.1.1").getStatus()).isEqualTo(200);
    }

    @Test
    void preflightDoNavegadorNaoConta() throws Exception {
        AtomicInteger passaram = new AtomicInteger();
        for (int i = 0; i < 10; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("OPTIONS", "/api/cards");
            filtro.doFilter(req, new MockHttpServletResponse(), (rq, rs) -> passaram.incrementAndGet());
        }
        assertThat(passaram).hasValue(10);
        assertThat(chamar("GET", "/api/status", "127.0.0.1").getStatus()).isEqualTo(200);
    }

    @Test
    void valoresPadraoQuandoNadaFoiConfigurado() {
        LimiteProperties p = LimiteProperties.padrao();
        assertThat(p.porMinuto()).isEqualTo(180);
        assertThat(p.gravacoesPorMinuto()).isEqualTo(60);
        assertThat(p.fotosPorMinuto()).isEqualTo(60);
        assertThat(p.publicoPorMinuto()).isEqualTo(60);
    }

    @Test
    void contadoresAntigosSaoJogadosForaQuandoAcumulam() throws Exception {
        for (int i = 0; i < 5_001; i++) {
            chamar("GET", "/api/status", "ip-" + i);
        }
        relogio.andar(Duration.ofMinutes(1));
        // a limpeza não pode atrapalhar quem chama no minuto novo
        assertThat(chamar("GET", "/api/status", "ip-0").getStatus()).isEqualTo(200);
    }

    private MockHttpServletResponse chamar(String metodo, String caminho, String ip) throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest(metodo, caminho);
        req.setRemoteAddr(ip);
        MockHttpServletResponse res = new MockHttpServletResponse();
        filtro.doFilter(req, res, new MockFilterChain());
        return res;
    }

    private static void logar(String sub) {
        Jwt jwt = Jwt.withTokenValue("t").header("alg", "none").subject(sub).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));
    }

    static final class RelogioDeTeste extends Clock {
        private Instant agora;

        RelogioDeTeste(Instant inicio) {
            this.agora = inicio;
        }

        void andar(Duration d) {
            agora = agora.plus(d);
        }

        @Override
        public Instant instant() {
            return agora;
        }

        @Override
        public java.time.ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }
    }
}
