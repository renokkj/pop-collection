package com.popcollection.api.common;

/** O pedido conflita com o que já existe (ex.: @username de outra pessoa). Vira 409. */
public class Conflito extends RuntimeException {

    public Conflito(String mensagem) {
        super(mensagem);
    }
}
