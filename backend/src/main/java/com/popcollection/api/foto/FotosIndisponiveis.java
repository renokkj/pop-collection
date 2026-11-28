package com.popcollection.api.foto;

/** O Storage do Supabase não respondeu, ou a API ainda não tem a chave para falar com ele. Vira 503. */
public class FotosIndisponiveis extends RuntimeException {

    public FotosIndisponiveis(String mensagem) {
        super(mensagem);
    }

    public FotosIndisponiveis(String mensagem, Throwable causa) {
        super(mensagem, causa);
    }
}
