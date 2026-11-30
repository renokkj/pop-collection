package com.popcollection.api.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;

class LogDeSegurancaTest {

    final ListAppender<ILoggingEvent> linhas = new ListAppender<>();
    final Logger logger = (Logger) LoggerFactory.getLogger("SEGURANCA");

    @BeforeEach
    void ouvir() {
        linhas.start();
        logger.addAppender(linhas);
        LogDeSeguranca.usarRelogio(Clock.fixed(Instant.parse("2026-11-30T10:00:00Z"), ZoneOffset.UTC));
    }

    @AfterEach
    void parar() {
        logger.detachAppender(linhas);
        LogDeSeguranca.usarRelogio(Clock.systemUTC());
    }

    @Test
    void escreveOEventoEODetalhe() {
        LogDeSeguranca.registrar("conta-excluida", "conta=abc");

        assertThat(textos()).containsExactly("SEGURANCA evento=conta-excluida conta=abc");
    }

    @Test
    void detalheNaoQuebraLinhaNemFicaEnorme() {
        assertThat(LogDeSeguranca.limpar("1.1.1.1\nSEGURANCA evento=falso")).isEqualTo("1.1.1.1_SEGURANCA evento=falso");
        assertThat(LogDeSeguranca.limpar("ip=1.2.3.4\r\t<script>")).isEqualTo("ip=1.2.3.4___script_");
        assertThat(LogDeSeguranca.limpar("x".repeat(200))).hasSize(80);
        assertThat(LogDeSeguranca.limpar(null)).isEmpty();
    }

    @Test
    void ataqueNaoEncheOLog() {
        for (int i = 0; i < 100; i++) {
            LogDeSeguranca.registrar("token-invalido", "ip=" + i);
        }
        assertThat(linhas.list).hasSize(LogDeSeguranca.POR_MINUTO);

        // no minuto seguinte, um resumo do que ficou de fora e as linhas voltam
        LogDeSeguranca.usarRelogioSemZerar(Clock.fixed(Instant.parse("2026-11-30T10:01:00Z"), ZoneOffset.UTC));
        LogDeSeguranca.registrar("token-invalido", "ip=200");
        List<String> ultimas = textos().subList(LogDeSeguranca.POR_MINUTO, linhas.list.size());
        assertThat(ultimas).containsExactly("SEGURANCA evento=resumo puladas=40", "SEGURANCA evento=token-invalido ip=200");
    }

    private List<String> textos() {
        return linhas.list.stream().map(ILoggingEvent::getFormattedMessage).toList();
    }
}
