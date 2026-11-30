package com.popcollection.api.foto;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;

import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.common.DadosInvalidos;

/**
 * Fotos dos cards, das capas de pasta e do perfil, no bucket privado do Supabase.
 * A API decide o caminho de cada envio, quem pode ver cada foto e quando uma foto pode ser apagada.
 */
@Service
public class FotoService {

    /** Até quantas fotos cabem num pedido de links. */
    public static final int MAXIMO_DE_LINKS = 500;
    /** Até quantas fotos cabem num pedido para apagar. */
    public static final int MAXIMO_PARA_APAGAR = 100;
    /** Quanto tempo um link vale, se o site não disser: 6 horas. */
    public static final int VALIDADE_PADRAO = 6 * 60 * 60;
    private static final int VALIDADE_MINIMA = 60;
    private static final int VALIDADE_MAXIMA = 24 * 60 * 60;

    /** Onde cada tipo de foto fica, dentro da pasta da pessoa no bucket. */
    private static final Map<String, String> PASTAS = Map.of("card", "", "pasta", "pastas/", "perfil", "perfil/");

    private static final Logger log = LoggerFactory.getLogger(FotoService.class);

    private final StorageClient storage;
    private final FotoRepository fotos;

    public FotoService(StorageClient storage, FotoRepository fotos) {
        this.storage = storage;
        this.fotos = fotos;
    }

    /** Reserva um caminho novo na pasta da pessoa e devolve o envio assinado para o site mandar o arquivo. */
    public EnvioAssinado prepararEnvio(UsuarioLogado u, String tipo) {
        String pasta = tipo == null ? null : PASTAS.get(tipo);
        if (pasta == null) {
            throw DadosInvalidos.campo("tipo", "Use card, pasta ou perfil.");
        }
        String path = u.id() + "/" + pasta + UUID.randomUUID() + ".jpg";
        return new EnvioAssinado(path, storage.assinarEnvio(path));
    }

    /**
     * Links assinados para as fotos pedidas. Só entram as que a pessoa pode ver;
     * as outras (e as que não existem mais) simplesmente não voltam.
     */
    @Transactional(readOnly = true)
    public Map<String, String> links(UsuarioLogado u, List<String> paths, Integer segundos) {
        Set<String> pedidas = caminhos(paths, MAXIMO_DE_LINKS);
        int validade = segundos == null ? VALIDADE_PADRAO : segundos;
        if (validade < VALIDADE_MINIMA || validade > VALIDADE_MAXIMA) {
            throw DadosInvalidos.campo("segundos", "Use de " + VALIDADE_MINIMA + " a " + VALIDADE_MAXIMA + " segundos.");
        }
        Set<String> permitidas = fotos.visiveis(u.id(), pedidas);
        List<String> lista = pedidas.stream().filter(permitidas::contains).toList();
        return lista.isEmpty() ? Map.of() : storage.assinarLeitura(lista, validade);
    }

    /**
     * Apaga fotos da própria pasta que não estão mais em nenhum card, pasta ou perfil
     * (ex.: um envio que não chegou a ser salvo, ou a foto de perfil antiga). Devolve quantas apagou.
     */
    @Transactional(readOnly = true)
    public int apagar(UsuarioLogado u, List<String> paths) {
        Set<String> pedidas = caminhos(paths, MAXIMO_PARA_APAGAR);
        Map<String, String> erros = new LinkedHashMap<>();
        for (String p : pedidas) {
            if (!p.startsWith(u.id() + "/")) {
                erros.put(p, "Só dá para apagar fotos da sua pasta.");
            }
        }
        if (!erros.isEmpty()) {
            throw new DadosInvalidos(erros);
        }
        return apagarSoltas(pedidas);
    }

    /**
     * Depois que o banco confirma que um card ou pasta largou uma foto, ela sai do Storage, se ninguém
     * mais usa (a mesma foto pode ser capa de pasta e foto de card). Se o Storage falhar, o card
     * continua apagado e a foto fica lá; nada quebra para a pessoa.
     */
    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void aoSoltarFotos(FotosSoltas soltas) {
        Set<String> daPessoa = new LinkedHashSet<>();
        soltas.paths().stream().filter(p -> p != null && p.startsWith(soltas.dono() + "/")).forEach(daPessoa::add);
        if (daPessoa.isEmpty() || !storage.configurado()) {
            return;
        }
        try {
            apagarSoltas(daPessoa);
        } catch (RuntimeException e) {
            log.warn("Não foi possível apagar {} foto(s) do Storage: {}", daPessoa.size(), e.getMessage());
        }
    }

    /**
     * Todas as fotos da pessoa no Storage (cards, capas de pasta e perfil), inclusive envios
     * que nunca chegaram a ser salvos. Usado antes de excluir a conta.
     */
    public Set<String> todasDaPessoa(UUID dono) {
        Set<String> todas = new LinkedHashSet<>();
        for (String pasta : Set.copyOf(PASTAS.values())) {
            todas.addAll(storage.listar(dono + "/" + pasta));
        }
        return todas;
    }

    /** Apaga do Storage, em partes, fotos que já não pertencem a ninguém (a conta foi excluída). */
    public void apagarDeVez(Collection<String> paths) {
        List<String> lista = List.copyOf(paths);
        for (int i = 0; i < lista.size(); i += MAXIMO_PARA_APAGAR) {
            storage.apagar(lista.subList(i, Math.min(lista.size(), i + MAXIMO_PARA_APAGAR)));
        }
    }

    private int apagarSoltas(Collection<String> paths) {
        Set<String> emUso = fotos.emUso(paths);
        List<String> soltas = new ArrayList<>(paths.stream().filter(p -> !emUso.contains(p)).toList());
        storage.apagar(soltas);
        return soltas.size();
    }

    private static Set<String> caminhos(List<String> paths, int maximo) {
        if (paths == null || paths.isEmpty() || paths.size() > maximo) {
            throw DadosInvalidos.campo("paths", "Envie de 1 a " + maximo + " caminhos.");
        }
        Set<String> unicos = new LinkedHashSet<>();
        for (String p : paths) {
            if (p == null || p.isBlank() || p.length() > 300 || p.contains("..")) {
                throw DadosInvalidos.campo("paths", "Algum caminho de foto não é válido.");
            }
            unicos.add(p);
        }
        return unicos;
    }

    /** O caminho reservado e o token do envio assinado (o site usa com uploadToSignedUrl). */
    public record EnvioAssinado(String path, String token) {
    }
}
