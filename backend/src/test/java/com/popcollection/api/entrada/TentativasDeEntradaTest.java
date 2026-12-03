package com.popcollection.api.entrada;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

import com.popcollection.api.auth.FalhaAoEntrar;

class TentativasDeEntradaTest {

    static Clock em(Duration depois) {
        return Clock.fixed(Instant.parse("2026-12-03T10:00:00Z").plus(depois), ZoneOffset.UTC);
    }

    @Test
    void cincoSenhasErradasTravamOUsuarioDeQualquerIpAteAJanelaAcabar() {
        TentativasDeEntrada t = new TentativasDeEntrada(em(Duration.ZERO));
        for (int i = 0; i < TentativasDeEntrada.ERROS_POR_USUARIO; i++) {
            t.conferir("ip-" + i, "luna");
            t.errou("luna", "ip-" + i);
        }
        assertThatThrownBy(() -> t.conferir("outro-ip", "luna")).isInstanceOf(FalhaAoEntrar.class);
        // outro @usuário segue livre
        assertThatCode(() -> t.conferir("outro-ip", "jiwoo")).doesNotThrowAnyException();

        TentativasDeEntrada depois = new TentativasDeEntrada(em(Duration.ofMinutes(16)));
        assertThatCode(() -> depois.conferir("ip", "luna")).doesNotThrowAnyException();
    }

    @Test
    void acertarZeraAsSenhasErradas() {
        TentativasDeEntrada t = new TentativasDeEntrada(em(Duration.ZERO));
        for (int i = 0; i < TentativasDeEntrada.ERROS_POR_USUARIO - 1; i++) {
            t.errou("luna", "ip");
        }
        t.acertou("luna");
        t.errou("luna", "ip");
        assertThatCode(() -> t.conferir("ip2", "luna")).doesNotThrowAnyException();
    }

    @Test
    void maisDeDezTentativasPorMinutoNoMesmoIpSaoRecusadas() {
        TentativasDeEntrada t = new TentativasDeEntrada(em(Duration.ZERO));
        for (int i = 0; i < TentativasDeEntrada.POR_IP_POR_MINUTO; i++) {
            t.conferir("1.2.3.4", "u" + i);
        }
        assertThatThrownBy(() -> t.conferir("1.2.3.4", "outro"))
                .isInstanceOfSatisfying(FalhaAoEntrar.class, e -> org.assertj.core.api.Assertions
                        .assertThat(e.motivo()).isEqualTo(FalhaAoEntrar.Motivo.MUITAS_TENTATIVAS));
        assertThatCode(() -> t.conferir("5.6.7.8", "outro")).doesNotThrowAnyException();
    }
}
