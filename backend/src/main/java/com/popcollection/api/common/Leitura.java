package com.popcollection.api.common;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Set;
import java.util.UUID;

import com.popcollection.api.common.Campos.ValorInvalido;

/** Converte os valores que chegam no JSON (texto, número, verdadeiro/falso) nos tipos do Java. */
public final class Leitura {

    /** numeric(10,2) do banco: até 99.999.999,99. */
    private static final BigDecimal MAXIMO = new BigDecimal("99999999.99");

    private Leitura() {
    }

    /** Texto obrigatório, sem espaços nas pontas, de 1 até {@code max} caracteres. */
    public static String texto(Object v, int max) {
        String s = textoOpcional(v, max);
        if (s == null) {
            throw new ValorInvalido("Preencha este campo.");
        }
        return s;
    }

    /** Texto opcional: vazio vira {@code null}. */
    public static String textoOpcional(Object v, int max) {
        if (v == null) {
            return null;
        }
        if (!(v instanceof String s)) {
            throw new ValorInvalido("Deve ser um texto.");
        }
        String t = s.strip();
        if (t.isEmpty()) {
            return null;
        }
        if (t.codePointCount(0, t.length()) > max) {
            throw new ValorInvalido("Use no máximo " + max + " caracteres.");
        }
        return t;
    }

    /** Uma das opções aceitas, por exemplo "individual" ou "ceg". */
    public static String opcao(Object v, Set<String> opcoes) {
        if (v instanceof String s && opcoes.contains(s)) {
            return s;
        }
        throw new ValorInvalido("Use um destes valores: " + String.join(", ", opcoes.stream().sorted().toList()) + ".");
    }

    /** Valor em reais, de 0 até 99.999.999,99, com no máximo 2 casas. */
    public static BigDecimal dinheiro(Object v) {
        BigDecimal d;
        if (v instanceof Number n) {
            d = new BigDecimal(n.toString());
        } else if (v instanceof String s) {
            try {
                d = new BigDecimal(s.strip());
            } catch (NumberFormatException e) {
                throw new ValorInvalido("Deve ser um valor em reais, como 12.50.");
            }
        } else {
            throw new ValorInvalido("Deve ser um valor em reais, como 12.50.");
        }
        if (d.signum() < 0) {
            throw new ValorInvalido("Não pode ser negativo.");
        }
        if (d.stripTrailingZeros().scale() > 2) {
            throw new ValorInvalido("Use no máximo 2 casas depois da vírgula.");
        }
        if (d.compareTo(MAXIMO) > 0) {
            throw new ValorInvalido("Valor alto demais.");
        }
        return d.setScale(2);
    }

    public static boolean logico(Object v) {
        if (v instanceof Boolean b) {
            return b;
        }
        throw new ValorInvalido("Deve ser true ou false.");
    }

    public static int inteiro(Object v) {
        if (v instanceof Integer i) {
            return i;
        }
        if (v instanceof Number n && n.doubleValue() == Math.rint(n.doubleValue())
                && Math.abs(n.doubleValue()) <= Integer.MAX_VALUE) {
            return n.intValue();
        }
        throw new ValorInvalido("Deve ser um número inteiro.");
    }

    public static UUID idOpcional(Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof String s) {
            try {
                return UUID.fromString(s);
            } catch (IllegalArgumentException e) {
                // cai no erro abaixo
            }
        }
        throw new ValorInvalido("Deve ser um id (UUID).");
    }

    /** Data no formato 2026-11-28. */
    public static LocalDate dataOpcional(Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof String s) {
            try {
                return LocalDate.parse(s);
            } catch (DateTimeParseException e) {
                // cai no erro abaixo
            }
        }
        throw new ValorInvalido("Deve ser uma data como 2026-11-28.");
    }

    /** Data e hora com fuso, como 2026-11-28T20:30:00Z ou 2026-11-28T17:30:00-03:00. */
    public static OffsetDateTime instanteOpcional(Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof String s) {
            try {
                return OffsetDateTime.parse(s);
            } catch (DateTimeParseException e) {
                // cai no erro abaixo
            }
        }
        throw new ValorInvalido("Deve ser data e hora como 2026-11-28T20:30:00Z.");
    }

    /** Caminho de foto no Storage: só dentro da pasta da própria pessoa ({@code <id da conta>/...}). */
    public static String caminhoDeFotoOpcional(Object v, UUID dono) {
        String s = textoOpcional(v, 300);
        if (s == null) {
            return null;
        }
        if (!s.startsWith(dono + "/") || s.contains("..")) {
            throw new ValorInvalido("A foto precisa estar na sua pasta do Storage.");
        }
        return s;
    }
}
