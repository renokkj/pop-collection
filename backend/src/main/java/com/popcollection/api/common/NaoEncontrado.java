package com.popcollection.api.common;

/**
 * O item não existe ou é de outra pessoa. Nos dois casos a resposta é a mesma (404),
 * para a API não revelar o que existe na conta dos outros.
 */
public class NaoEncontrado extends RuntimeException {

    public NaoEncontrado(String mensagem) {
        super(mensagem);
    }
}
