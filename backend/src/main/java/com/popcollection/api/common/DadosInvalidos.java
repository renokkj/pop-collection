package com.popcollection.api.common;

import java.util.Map;

/** Um ou mais campos enviados não estão certos. Vira 400 com a lista de campos. */
public class DadosInvalidos extends RuntimeException {

    private final Map<String, String> campos;

    public DadosInvalidos(Map<String, String> campos) {
        super("Alguns campos não estão certos: " + campos);
        this.campos = Map.copyOf(campos);
    }

    public static DadosInvalidos campo(String campo, String mensagem) {
        return new DadosInvalidos(Map.of(campo, mensagem));
    }

    public Map<String, String> campos() {
        return campos;
    }
}
