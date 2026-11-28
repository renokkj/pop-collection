package com.popcollection.api.group;

import static com.popcollection.api.common.Leitura.dinheiro;
import static com.popcollection.api.common.Leitura.logico;
import static com.popcollection.api.common.Leitura.opcao;
import static com.popcollection.api.common.Leitura.texto;

import com.popcollection.api.card.CardCampos;
import com.popcollection.api.common.Campos;

/** Campos de um grupo que o site pode enviar ao criar ou editar. */
public final class GrupoCampos {

    public static final Campos<CardGroup> CAMPOS = new Campos<CardGroup>()
            .campo("name", (g, v) -> g.setName(texto(v, 80)))
            .campo("purchase_type", (g, v) -> g.setPurchaseType(opcao(v, CardCampos.TIPOS_DE_COMPRA)))
            .campo("origin", (g, v) -> g.setOrigin(opcao(v, CardCampos.ORIGENS)))
            .campo("shipping", (g, v) -> g.setShipping(dinheiro(v)))
            .campo("shipping_to_gom", (g, v) -> g.setShippingToGom(dinheiro(v)))
            .campo("import_tax", (g, v) -> g.setImportTax(dinheiro(v)))
            .campo("paid_shipping", (g, v) -> g.setPaidShipping(logico(v)))
            .campo("paid_shipping_to_gom", (g, v) -> g.setPaidShippingToGom(logico(v)))
            .campo("paid_tax", (g, v) -> g.setPaidTax(logico(v)));

    private GrupoCampos() {
    }
}
