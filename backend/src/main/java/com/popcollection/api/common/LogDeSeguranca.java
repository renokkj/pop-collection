package com.popcollection.api.common;

import java.time.Clock;
import java.util.concurrent.atomic.AtomicLong;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Linhas "SEGURANCA" no log do Render: conta excluída, limite de chamadas estourado, token inválido,
 * pedido grande demais. Só vai o id da conta ou o IP, nunca e-mail, senha ou token.
 * Para um ataque não encher o log, passam no máximo {@value #POR_MINUTO} linhas por minuto
 * (as que sobram são contadas e aparecem num resumo na linha seguinte).
 */
public final class LogDeSeguranca {

    static final int POR_MINUTO = 60;
    private static final Logger log = LoggerFactory.getLogger("SEGURANCA");

    private static volatile Clock relogio = Clock.systemUTC();
    private static final AtomicLong minuto = new AtomicLong();
    private static final AtomicLong usadas = new AtomicLong();
    private static final AtomicLong caladas = new AtomicLong();

    private LogDeSeguranca() {
    }

    /** {@code evento} é uma palavra fixa (ex.: "conta-excluida"); {@code detalhe}, o id da conta ou o IP. */
    public static void registrar(String evento, String detalhe) {
        long agora = relogio.millis() / 60_000;
        if (minuto.getAndSet(agora) != agora) {
            long puladas = caladas.getAndSet(0);
            usadas.set(0);
            if (puladas > 0) {
                log.warn("SEGURANCA evento=resumo puladas={}", puladas);
            }
        }
        if (usadas.incrementAndGet() > POR_MINUTO) {
            caladas.incrementAndGet();
            return;
        }
        log.warn("SEGURANCA evento={} {}", evento, limpar(detalhe));
    }

    /**
     * O detalhe pode vir de um cabeçalho que a pessoa escreveu: sem quebra de linha (não dá para forjar
     * outra linha no log), só letras, números e {@code . : = / @ - _} e espaço, e no máximo 80 caracteres.
     */
    static String limpar(String detalhe) {
        if (detalhe == null) {
            return "";
        }
        String s = detalhe.replace('\n', '_').replace('\r', '_').replaceAll("[^A-Za-z0-9.:=/@ _-]", "_");
        return s.length() > 80 ? s.substring(0, 80) : s;
    }

    /** Só para os testes. */
    static void usarRelogio(Clock c) {
        relogio = c;
        minuto.set(c.millis() / 60_000);
        usadas.set(0);
        caladas.set(0);
    }

    /** Só para os testes: troca o relógio sem zerar as contas. */
    static void usarRelogioSemZerar(Clock c) {
        relogio = c;
    }
}
