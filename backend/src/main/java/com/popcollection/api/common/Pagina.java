package com.popcollection.api.common;

import java.util.List;

import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

/**
 * Um pedaço de uma lista longa. {@code pagina} começa em 0; {@code temMais} diz se vale pedir a próxima.
 * As consultas buscam um item a mais do que o tamanho só para saber se existe uma próxima página.
 */
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public record Pagina<T>(List<T> itens, int pagina, int tamanho, boolean temMais) {

    /** Recebe até {@code tamanho + 1} itens e corta o excesso. */
    public static <T> Pagina<T> de(List<T> itensMaisUm, int pagina, int tamanho) {
        boolean mais = itensMaisUm.size() > tamanho;
        return new Pagina<>(mais ? List.copyOf(itensMaisUm.subList(0, tamanho)) : itensMaisUm, pagina, tamanho, mais);
    }

    /** Confere o número da página pedida (0, 1, 2…). */
    public static int validar(Integer pagina) {
        if (pagina == null) {
            return 0;
        }
        if (pagina < 0 || pagina > 10_000) {
            throw DadosInvalidos.campo("pagina", "Use um número de página entre 0 e 10000.");
        }
        return pagina;
    }
}
