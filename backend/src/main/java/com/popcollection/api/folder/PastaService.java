package com.popcollection.api.folder;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.common.DadosInvalidos;
import com.popcollection.api.common.Leitura;
import com.popcollection.api.common.NaoEncontrado;
import com.popcollection.api.foto.FotosSoltas;

/** Pastas do Binder e da Wishlist da pessoa logada. */
@Service
public class PastaService {

    private final FolderRepository pastas;
    private final Clock clock;
    private final ApplicationEventPublisher eventos;

    public PastaService(FolderRepository pastas, Clock clock, ApplicationEventPublisher eventos) {
        this.pastas = pastas;
        this.clock = clock;
        this.eventos = eventos;
    }

    @Transactional(readOnly = true)
    public List<PastaResposta> listar(UsuarioLogado u, String escopo) {
        List<Folder> lista = escopo == null
                ? pastas.findByUserIdOrderByPositionAscCreatedAtAsc(u.id())
                : pastas.findByUserIdAndScopeOrderByPositionAscCreatedAtAsc(u.id(), escopo(escopo));
        return lista.stream().map(PastaResposta::de).toList();
    }

    /** Cria a pasta; sem "position", ela entra no fim da lista daquele escopo. */
    @Transactional
    public PastaResposta criar(UsuarioLogado u, Map<String, Object> dados) {
        Folder f = new Folder(u.id(), OffsetDateTime.now(clock));
        PastaCampos.CAMPOS.aplicar(f, dados);
        if (f.getName() == null) {
            throw DadosInvalidos.campo("name", "Preencha este campo.");
        }
        if (!dados.containsKey("position")) {
            int ultima = pastas.findByUserIdAndScopeOrderByPositionAscCreatedAtAsc(u.id(), f.getScope()).stream()
                    .mapToInt(Folder::getPosition).max().orElse(0);
            f.setPosition(ultima + 1);
        }
        return PastaResposta.de(pastas.saveAndFlush(f));
    }

    @Transactional
    public PastaResposta alterar(UsuarioLogado u, UUID id, Map<String, Object> alteracao) {
        Folder f = minha(u, id);
        String capaAntes = f.getCoverPath();
        PastaCampos.CAMPOS.aplicar(f, alteracao);
        PastaResposta resposta = PastaResposta.de(pastas.saveAndFlush(f));
        soltarSeTrocou(u, capaAntes, f.getCoverPath());
        return resposta;
    }

    /** Apaga a pasta; os cards dela continuam, só ficam sem pasta (o banco cuida disso). */
    @Transactional
    public void apagar(UsuarioLogado u, UUID id) {
        Folder f = minha(u, id);
        pastas.delete(f);
        soltarSeTrocou(u, f.getCoverPath(), null);
    }

    /** A capa antiga saiu da pasta: depois de salvar, a API apaga do Storage se ninguém mais usa. */
    private void soltarSeTrocou(UsuarioLogado u, String antes, String depois) {
        if (antes != null && !antes.equals(depois)) {
            eventos.publishEvent(new FotosSoltas(u.id(), Set.of(antes)));
        }
    }

    private Folder minha(UsuarioLogado u, UUID id) {
        return pastas.findByIdAndUserId(id, u.id()).orElseThrow(() -> new NaoEncontrado("Pasta não encontrada."));
    }

    private static String escopo(String s) {
        try {
            return Leitura.opcao(s, PastaCampos.ESCOPOS);
        } catch (RuntimeException e) {
            throw DadosInvalidos.campo("scope", e.getMessage());
        }
    }
}
