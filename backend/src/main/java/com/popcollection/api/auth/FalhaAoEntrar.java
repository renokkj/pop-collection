package com.popcollection.api.auth;

/**
 * O login pelo @username não deu certo. Usuário que não existe e senha errada viram o mesmo
 * {@link Motivo#SENHA_ERRADA}, para ninguém descobrir quais nomes de usuário têm conta.
 */
public class FalhaAoEntrar extends RuntimeException {

    public enum Motivo {
        /** usuário que não existe ou senha errada (401) */
        SENHA_ERRADA,
        /** a senha estava certa, mas o e-mail ainda não foi confirmado (403) */
        EMAIL_NAO_CONFIRMADO,
        /** tentativas demais, aqui ou no Supabase (429) */
        MUITAS_TENTATIVAS
    }

    private final Motivo motivo;

    public FalhaAoEntrar(Motivo motivo) {
        super(motivo.name(), null, false, false);
        this.motivo = motivo;
    }

    public Motivo motivo() {
        return motivo;
    }
}
