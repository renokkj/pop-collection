package com.popcollection.api.auth;

/** O login do Supabase não respondeu, ou a API ainda não tem a chave para falar com ele. Vira 503. */
public class ContaIndisponivel extends RuntimeException {

    public ContaIndisponivel(String mensagem) {
        super(mensagem);
    }

    public ContaIndisponivel(String mensagem, Throwable causa) {
        super(mensagem, causa);
    }
}
