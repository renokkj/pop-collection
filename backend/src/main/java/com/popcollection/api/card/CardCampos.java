package com.popcollection.api.card;

import static com.popcollection.api.common.Leitura.caminhoDeFotoOpcional;
import static com.popcollection.api.common.Leitura.dataOpcional;
import static com.popcollection.api.common.Leitura.dinheiro;
import static com.popcollection.api.common.Leitura.idOpcional;
import static com.popcollection.api.common.Leitura.instanteOpcional;
import static com.popcollection.api.common.Leitura.logico;
import static com.popcollection.api.common.Leitura.opcao;
import static com.popcollection.api.common.Leitura.texto;
import static com.popcollection.api.common.Leitura.textoOpcional;

import java.util.Set;

import com.popcollection.api.common.Campos;

/** Campos de um card que o site pode enviar ao cadastrar ou editar, com as mesmas regras do banco. */
public final class CardCampos {

    public static final Set<String> MODALIDADES = Set.of("compra", "binder", "wishlist");
    public static final Set<String> TIPOS_DE_COMPRA = Set.of("individual", "ceg");
    public static final Set<String> ORIGENS = Set.of("nacional", "internacional");

    public static final Campos<Card> CAMPOS = new Campos<Card>()
            .campo("name", (c, v) -> c.setName(texto(v, 120)))
            .campo("seller", (c, v) -> c.setSeller(textoOpcional(v, 80)))
            .campo("artist", (c, v) -> c.setArtist(textoOpcional(v, 60)))
            .campo("kind", (c, v) -> c.setKind(opcao(v, MODALIDADES)))
            .campo("price", (c, v) -> c.setPrice(dinheiro(v)))
            .campo("shipping", (c, v) -> c.setShipping(dinheiro(v)))
            .campo("shipping_to_gom", (c, v) -> c.setShippingToGom(dinheiro(v)))
            .campo("import_tax", (c, v) -> c.setImportTax(dinheiro(v)))
            .campo("paid_price", (c, v) -> c.setPaidPrice(logico(v)))
            .campo("paid_shipping", (c, v) -> c.setPaidShipping(logico(v)))
            .campo("paid_shipping_to_gom", (c, v) -> c.setPaidShippingToGom(logico(v)))
            .campo("paid_tax", (c, v) -> c.setPaidTax(logico(v)))
            .campo("purchase_type", (c, v) -> c.setPurchaseType(opcao(v, TIPOS_DE_COMPRA)))
            .campo("origin", (c, v) -> c.setOrigin(opcao(v, ORIGENS)))
            .campo("arrived", (c, v) -> c.setArrived(logico(v)))
            .campo("arrived_at", (c, v) -> c.setArrivedAt(instanteOpcional(v)))
            .campo("gift", (c, v) -> c.setGift(logico(v)))
            .campo("group_id", (c, v) -> c.setGroupId(idOpcional(v)))
            .campo("folder_id", (c, v) -> c.setFolderId(idOpcional(v)))
            .campo("image_path", (c, v) -> c.setImagePath(caminhoDeFotoOpcional(v, c.getUserId())))
            .campo("in_binder", (c, v) -> c.setInBinder(logico(v)))
            .campo("purchased_on", (c, v) -> c.setPurchasedOn(dataOpcional(v)))
            .campo("expected_on", (c, v) -> c.setExpectedOn(dataOpcional(v)))
            .campo("wished_at", (c, v) -> c.setWishedAt(instanteOpcional(v)));

    private CardCampos() {
    }
}
