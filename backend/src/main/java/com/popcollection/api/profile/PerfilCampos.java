package com.popcollection.api.profile;

import static com.popcollection.api.common.Leitura.opcao;
import static com.popcollection.api.common.Leitura.texto;
import static com.popcollection.api.common.Leitura.textoOpcional;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import com.popcollection.api.common.Campos;
import com.popcollection.api.common.Campos.ValorInvalido;

/** Campos do próprio perfil que o site pode enviar, com as mesmas regras do schema.sql. */
public final class PerfilCampos {

    public static final Set<String> VISIBILIDADES = Set.of("todos", "so_eu");

    private static final Pattern USERNAME = Pattern.compile("^[a-z0-9._]{3,20}$");
    private static final Set<String> RESERVADOS = Set.of("admin", "administrador", "suporte", "support", "popcollection",
            "pop.collection", "pop_collection", "perfil", "busca", "colecionadores", "null", "undefined");

    public static final Campos<Profile> CAMPOS = new Campos<Profile>()
            .campo("username", (p, v) -> p.setUsername(username(v)))
            .campo("display_name", (p, v) -> p.setDisplayName(texto(v, 40)))
            .campo("avatar_path", (p, v) -> p.setAvatarPath(avatar(v, p)))
            .campo("favorite_groups", (p, v) -> p.setFavoriteGroups(grupos(v)))
            .campo("binder_visibility", (p, v) -> p.setBinderVisibility(opcao(v, VISIBILIDADES)))
            .campo("wishlist_visibility", (p, v) -> p.setWishlistVisibility(opcao(v, VISIBILIDADES)));

    private PerfilCampos() {
    }

    /** Minúsculo, sem @ e sem espaços nas pontas; de 3 a 20 letras, números, ponto e sublinhado. */
    public static String username(Object v) {
        String s = texto(v, 40).toLowerCase(Locale.ROOT).replaceFirst("^@+", "");
        if (!USERNAME.matcher(s).matches()) {
            throw new ValorInvalido("Use de 3 a 20 letras minúsculas, números, ponto ou sublinhado.");
        }
        if (s.startsWith(".") || s.endsWith(".") || s.contains("..")) {
            throw new ValorInvalido("O ponto não pode ficar no começo, no fim ou repetido.");
        }
        if (RESERVADOS.contains(s)) {
            throw new ValorInvalido("Esse nome de usuário é reservado.");
        }
        return s;
    }

    private static String avatar(Object v, Profile p) {
        String s = textoOpcional(v, 300);
        if (s != null && (!s.startsWith(p.getId() + "/perfil/") || s.contains(".."))) {
            throw new ValorInvalido("A foto de perfil precisa estar na sua pasta perfil/ do Storage.");
        }
        return s;
    }

    private static List<String> grupos(Object v) {
        if (v == null) {
            return List.of();
        }
        if (!(v instanceof List<?> lista)) {
            throw new ValorInvalido("Envie uma lista de grupos.");
        }
        Set<String> unicos = new LinkedHashSet<>();
        for (Object g : lista) {
            String s = textoOpcional(g, 60);
            if (s != null) {
                unicos.add(s);
            }
        }
        if (unicos.size() > 5 || String.join(",", unicos).length() > 310) {
            throw new ValorInvalido("Escolha no máximo 5 grupos.");
        }
        return new ArrayList<>(unicos);
    }
}
