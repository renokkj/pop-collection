package com.popcollection.api.folder;

import static com.popcollection.api.common.Leitura.caminhoDeFotoOpcional;
import static com.popcollection.api.common.Leitura.inteiro;
import static com.popcollection.api.common.Leitura.opcao;
import static com.popcollection.api.common.Leitura.texto;

import java.util.Set;

import com.popcollection.api.common.Campos;

/** Campos de uma pasta que o site pode enviar ao criar ou editar. */
public final class PastaCampos {

    public static final Set<String> ESCOPOS = Set.of("binder", "wishlist");

    public static final Campos<Folder> CAMPOS = new Campos<Folder>()
            .campo("name", (f, v) -> f.setName(texto(v, 60)))
            .campo("scope", (f, v) -> f.setScope(opcao(v, ESCOPOS)))
            .campo("cover_path", (f, v) -> f.setCoverPath(caminhoDeFotoOpcional(v, f.getUserId())))
            .campo("position", (f, v) -> f.setPosition(inteiro(v)));

    private PastaCampos() {
    }
}
