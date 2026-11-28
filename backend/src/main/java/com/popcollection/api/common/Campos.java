package com.popcollection.api.common;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.function.BiConsumer;

/**
 * Lista dos campos que o site pode enviar para um tipo de registro (card, grupo, pasta)
 * e como cada um é lido e gravado.
 *
 * <p>Serve tanto para cadastrar quanto para editar: na edição, só os campos que vieram no JSON
 * mudam, e um campo enviado como {@code null} é apagado (por exemplo, tirar o card do grupo).
 * Campo desconhecido é recusado, então ninguém consegue mexer em {@code user_id} ou {@code id}.
 */
public final class Campos<T> {

    private final Map<String, BiConsumer<T, Object>> campos = new LinkedHashMap<>();

    /** Registra um campo: o nome no JSON e o que fazer com o valor (pode lançar {@link ValorInvalido}). */
    public Campos<T> campo(String nome, BiConsumer<T, Object> gravar) {
        campos.put(nome, gravar);
        return this;
    }

    public Set<String> nomes() {
        return campos.keySet();
    }

    /** Aplica os valores no registro; junta os erros de todos os campos e lança {@link DadosInvalidos}. */
    public void aplicar(T alvo, Map<String, Object> valores) {
        if (valores == null || valores.isEmpty()) {
            throw DadosInvalidos.campo("corpo", "Envie pelo menos um campo.");
        }
        Map<String, String> erros = new LinkedHashMap<>();
        valores.forEach((nome, valor) -> {
            BiConsumer<T, Object> gravar = campos.get(nome);
            if (gravar == null) {
                erros.put(nome, "Campo desconhecido.");
                return;
            }
            try {
                gravar.accept(alvo, valor);
            } catch (ValorInvalido e) {
                erros.put(nome, e.getMessage());
            }
        });
        if (!erros.isEmpty()) {
            throw new DadosInvalidos(erros);
        }
    }

    /** Valor de um campo que não pode ser aceito; a mensagem vai para o site. */
    public static class ValorInvalido extends RuntimeException {
        public ValorInvalido(String mensagem) {
            super(mensagem);
        }
    }
}
