package com.popcollection.api.card;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.common.DadosInvalidos;
import com.popcollection.api.common.NaoEncontrado;
import com.popcollection.api.folder.FolderRepository;
import com.popcollection.api.foto.FotosSoltas;
import com.popcollection.api.group.CardGroupRepository;

/** Cadastro, edição e exclusão de cards, sempre só da pessoa logada. */
@Service
public class CardService {

    /** Limite de cards num cadastro em lote ou numa alteração em lote. */
    public static final int MAXIMO_POR_VEZ = 100;

    private final CardRepository cards;
    private final CardGroupRepository grupos;
    private final FolderRepository pastas;
    private final Clock clock;
    private final ApplicationEventPublisher eventos;

    public CardService(CardRepository cards, CardGroupRepository grupos, FolderRepository pastas, Clock clock,
            ApplicationEventPublisher eventos) {
        this.cards = cards;
        this.grupos = grupos;
        this.pastas = pastas;
        this.clock = clock;
        this.eventos = eventos;
    }

    @Transactional(readOnly = true)
    public List<CardResposta> listar(UsuarioLogado u) {
        return cards.findByUserIdOrderByCreatedAtDescNameAsc(u.id()).stream().map(CardResposta::de).toList();
    }

    /** Cadastra um ou vários cards de uma vez (o "registrar 2+ cards" do site): ou entram todos, ou nenhum. */
    @Transactional
    public List<CardResposta> cadastrar(UsuarioLogado u, List<Map<String, Object>> novos) {
        if (novos == null || novos.isEmpty() || novos.size() > MAXIMO_POR_VEZ) {
            throw DadosInvalidos.campo("cards", "Envie de 1 a " + MAXIMO_POR_VEZ + " cards.");
        }
        OffsetDateTime agora = OffsetDateTime.now(clock);
        LocalDate hoje = LocalDate.now(clock);
        List<Card> lista = new ArrayList<>();
        for (int i = 0; i < novos.size(); i++) {
            Card c = new Card(u.id(), agora, hoje);
            int n = i;
            comPrefixo(novos.size() > 1 ? "[" + n + "]." : "", () -> {
                CardCampos.CAMPOS.aplicar(c, novos.get(n));
                validar(c);
            });
            lista.add(c);
        }
        return cards.saveAll(lista).stream().map(CardResposta::de).toList();
    }

    @Transactional
    public CardResposta alterar(UsuarioLogado u, UUID id, Map<String, Object> alteracao) {
        Card c = cards.findByIdAndUserId(id, u.id()).orElseThrow(() -> new NaoEncontrado("Card não encontrado."));
        String fotoAntes = c.getImagePath();
        CardCampos.CAMPOS.aplicar(c, alteracao);
        validar(c);
        CardResposta resposta = CardResposta.de(cards.saveAndFlush(c));
        soltarSeTrocou(u, fotoAntes, c.getImagePath());
        return resposta;
    }

    /** A mesma alteração em vários cards (ex.: "Todos chegaram"): ou muda em todos, ou em nenhum. */
    @Transactional
    public List<CardResposta> alterarVarios(UsuarioLogado u, List<UUID> ids, Map<String, Object> alteracao) {
        List<Card> lista = meus(u.id(), ids);
        Set<String> soltas = new LinkedHashSet<>();
        for (Card c : lista) {
            String fotoAntes = c.getImagePath();
            CardCampos.CAMPOS.aplicar(c, alteracao);
            validar(c);
            if (fotoAntes != null && !fotoAntes.equals(c.getImagePath())) {
                soltas.add(fotoAntes);
            }
        }
        List<CardResposta> resposta = cards.saveAllAndFlush(lista).stream().map(CardResposta::de).toList();
        if (!soltas.isEmpty()) {
            eventos.publishEvent(new FotosSoltas(u.id(), soltas));
        }
        return resposta;
    }

    @Transactional
    public void apagar(UsuarioLogado u, UUID id) {
        Card c = cards.findByIdAndUserId(id, u.id()).orElseThrow(() -> new NaoEncontrado("Card não encontrado."));
        cards.delete(c);
        soltarSeTrocou(u, c.getImagePath(), null);
    }

    /** Apaga vários cards de uma vez (o "Excluir" da seleção do Binder e da Wishlist): ou apaga todos, ou nenhum. */
    @Transactional
    public void apagarVarios(UsuarioLogado u, List<UUID> ids) {
        List<Card> lista = meus(u.id(), ids);
        Set<String> soltas = new LinkedHashSet<>();
        for (Card c : lista) {
            if (c.getImagePath() != null) {
                soltas.add(c.getImagePath());
            }
        }
        cards.deleteAll(lista);
        if (!soltas.isEmpty()) {
            eventos.publishEvent(new FotosSoltas(u.id(), soltas));
        }
    }

    /** A foto antiga saiu do card: depois de salvar, a API apaga do Storage se ninguém mais usa. */
    private void soltarSeTrocou(UsuarioLogado u, String antes, String depois) {
        if (antes != null && !antes.equals(depois)) {
            eventos.publishEvent(new FotosSoltas(u.id(), Set.of(antes)));
        }
    }

    /**
     * Deixa no grupo exatamente os cards da lista: os que saíram ficam sem grupo.
     * Um card que já está em outro pedido não é tirado de lá.
     */
    @Transactional
    public List<CardResposta> definirGrupo(UsuarioLogado u, UUID grupoId, List<UUID> ids) {
        if (!grupos.existsByIdAndUserId(grupoId, u.id())) {
            throw new NaoEncontrado("Grupo não encontrado.");
        }
        List<Card> entram = ids == null || ids.isEmpty() ? List.of() : meus(u.id(), ids);
        Map<String, String> erros = new LinkedHashMap<>();
        for (Card c : entram) {
            if (!c.isCompra()) {
                erros.put(c.getId().toString(), "Só compras entram num grupo.");
            } else if (c.getGroupId() != null && !c.getGroupId().equals(grupoId)) {
                erros.put(c.getId().toString(), "Este card já está em outro grupo.");
            }
        }
        if (!erros.isEmpty()) {
            throw new DadosInvalidos(erros);
        }
        Set<UUID> ficam = new LinkedHashSet<>(ids == null ? List.of() : ids);
        for (Card c : cards.findByUserIdAndGroupId(u.id(), grupoId)) {
            if (!ficam.contains(c.getId())) {
                c.setGroupId(null);
            }
        }
        entram.forEach(c -> c.setGroupId(grupoId));
        cards.flush();
        return cards.findByUserIdAndGroupId(u.id(), grupoId).stream().map(CardResposta::de).toList();
    }

    private List<Card> meus(UUID dono, List<UUID> ids) {
        if (ids == null || ids.isEmpty() || ids.size() > MAXIMO_POR_VEZ) {
            throw DadosInvalidos.campo("ids", "Envie de 1 a " + MAXIMO_POR_VEZ + " ids.");
        }
        Set<UUID> unicos = new LinkedHashSet<>(ids);
        List<Card> lista = cards.findByUserIdAndIdIn(dono, unicos);
        if (lista.size() != unicos.size()) {
            throw new NaoEncontrado("Algum dos cards não foi encontrado.");
        }
        return lista;
    }

    /** Regras que dependem de mais de um campo ou de outros registros. */
    private void validar(Card c) {
        Map<String, String> erros = new LinkedHashMap<>();
        if (c.getName() == null) {
            erros.put("name", "Preencha este campo.");
        }
        if (!c.isCompra() && c.temValores()) {
            erros.put("kind", "Cards do Binder e da Wishlist não têm valores nem grupo.");
        }
        if (c.getGroupId() != null && !grupos.existsByIdAndUserId(c.getGroupId(), c.getUserId())) {
            erros.put("group_id", "Grupo não encontrado.");
        }
        if (c.getFolderId() != null && !pastas.existsByIdAndUserId(c.getFolderId(), c.getUserId())) {
            erros.put("folder_id", "Pasta não encontrada.");
        }
        if (!erros.isEmpty()) {
            throw new DadosInvalidos(erros);
        }
    }

    /** No cadastro em lote, o erro diz qual card da lista está errado: "[1].name". */
    private static void comPrefixo(String prefixo, Runnable acao) {
        try {
            acao.run();
        } catch (DadosInvalidos e) {
            if (prefixo.isEmpty()) {
                throw e;
            }
            Map<String, String> campos = new LinkedHashMap<>();
            e.campos().forEach((k, v) -> campos.put(prefixo + k, v));
            throw new DadosInvalidos(campos);
        }
    }
}
