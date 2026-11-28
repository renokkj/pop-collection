package com.popcollection.api.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.popcollection.api.common.Campos.ValorInvalido;

class LeituraTest {

    static final UUID DONO = UUID.fromString("11111111-1111-1111-1111-111111111111");

    @Test
    void dinheiroAceitaNumeroOuTextoComAteDuasCasas() {
        assertThat(Leitura.dinheiro(12.5)).isEqualTo(new BigDecimal("12.50"));
        assertThat(Leitura.dinheiro("7")).isEqualTo(new BigDecimal("7.00"));
        assertThat(Leitura.dinheiro(0)).isEqualTo(new BigDecimal("0.00"));
        assertThatThrownBy(() -> Leitura.dinheiro(-1)).isInstanceOf(ValorInvalido.class);
        assertThatThrownBy(() -> Leitura.dinheiro(1.234)).hasMessageContaining("2 casas");
        assertThatThrownBy(() -> Leitura.dinheiro(100_000_000)).hasMessageContaining("alto");
        assertThatThrownBy(() -> Leitura.dinheiro(null)).isInstanceOf(ValorInvalido.class);
        assertThatThrownBy(() -> Leitura.dinheiro(true)).isInstanceOf(ValorInvalido.class);
    }

    @Test
    void textoTiraEspacosEContaCaracteres() {
        assertThat(Leitura.texto("  Karina ", 120)).isEqualTo("Karina");
        assertThat(Leitura.textoOpcional("   ", 80)).isNull();
        assertThat(Leitura.texto("🐰".repeat(3), 3)).hasSize(6); // emoji conta como 1 caractere, como no banco
        assertThatThrownBy(() -> Leitura.texto("", 10)).hasMessage("Preencha este campo.");
        assertThatThrownBy(() -> Leitura.texto("abcd", 3)).hasMessageContaining("3 caracteres");
        assertThatThrownBy(() -> Leitura.texto(5, 3)).isInstanceOf(ValorInvalido.class);
    }

    @Test
    void opcoesDatasEIds() {
        assertThat(Leitura.opcao("ceg", Set.of("individual", "ceg"))).isEqualTo("ceg");
        assertThatThrownBy(() -> Leitura.opcao("CEG", Set.of("individual", "ceg"))).isInstanceOf(ValorInvalido.class);
        assertThat(Leitura.dataOpcional("2026-11-28")).isEqualTo(LocalDate.of(2026, 11, 28));
        assertThatThrownBy(() -> Leitura.dataOpcional("28/11/2026")).isInstanceOf(ValorInvalido.class);
        assertThat(Leitura.idOpcional(null)).isNull();
        assertThatThrownBy(() -> Leitura.idOpcional("abc")).isInstanceOf(ValorInvalido.class);
        assertThat(Leitura.inteiro(3.0)).isEqualTo(3);
        assertThatThrownBy(() -> Leitura.inteiro(2.5)).isInstanceOf(ValorInvalido.class);
    }

    @Test
    void fotoSoNaPastaDoDono() {
        assertThat(Leitura.caminhoDeFotoOpcional(DONO + "/a.jpg", DONO)).isEqualTo(DONO + "/a.jpg");
        assertThatThrownBy(() -> Leitura.caminhoDeFotoOpcional("outra/a.jpg", DONO)).isInstanceOf(ValorInvalido.class);
        assertThatThrownBy(() -> Leitura.caminhoDeFotoOpcional(DONO + "/../x/a.jpg", DONO)).isInstanceOf(ValorInvalido.class);
    }

    @Test
    void camposJuntaTodosOsErros() {
        record Coisa(StringBuilder nome) {
        }
        Campos<Coisa> campos = new Campos<Coisa>().campo("nome", (c, v) -> c.nome().append(Leitura.texto(v, 5)));
        assertThatThrownBy(() -> campos.aplicar(new Coisa(new StringBuilder()), Map.of("nome", "", "id", 1)))
                .isInstanceOfSatisfying(DadosInvalidos.class, e -> assertThat(e.campos())
                        .containsEntry("nome", "Preencha este campo.")
                        .containsEntry("id", "Campo desconhecido."));
        assertThatThrownBy(() -> campos.aplicar(new Coisa(new StringBuilder()), Map.of()))
                .isInstanceOf(DadosInvalidos.class);
    }
}
