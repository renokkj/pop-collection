package com.popcollection.api.group;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.common.DadosInvalidos;
import com.popcollection.api.common.NaoEncontrado;

/** Grupos de compra da pessoa logada. */
@Service
public class GrupoService {

    private final CardGroupRepository grupos;
    private final Clock clock;

    public GrupoService(CardGroupRepository grupos, Clock clock) {
        this.grupos = grupos;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<GrupoResposta> listar(UsuarioLogado u) {
        return grupos.findByUserIdOrderByCreatedAtDesc(u.id()).stream().map(GrupoResposta::de).toList();
    }

    @Transactional
    public GrupoResposta criar(UsuarioLogado u, Map<String, Object> dados) {
        CardGroup g = new CardGroup(u.id(), OffsetDateTime.now(clock));
        GrupoCampos.CAMPOS.aplicar(g, dados);
        if (g.getName() == null) {
            throw DadosInvalidos.campo("name", "Preencha este campo.");
        }
        return GrupoResposta.de(grupos.saveAndFlush(g));
    }

    @Transactional
    public GrupoResposta alterar(UsuarioLogado u, UUID id, Map<String, Object> alteracao) {
        CardGroup g = meu(u, id);
        GrupoCampos.CAMPOS.aplicar(g, alteracao);
        return GrupoResposta.de(grupos.saveAndFlush(g));
    }

    /** Apaga o grupo; os cards continuam cadastrados, só ficam sem grupo (o banco cuida disso). */
    @Transactional
    public void apagar(UsuarioLogado u, UUID id) {
        grupos.delete(meu(u, id));
    }

    private CardGroup meu(UsuarioLogado u, UUID id) {
        return grupos.findByIdAndUserId(id, u.id()).orElseThrow(() -> new NaoEncontrado("Grupo não encontrado."));
    }
}
