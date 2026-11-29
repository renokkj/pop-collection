package com.popcollection.api.profile;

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
import com.popcollection.api.common.Campos.ValorInvalido;
import com.popcollection.api.common.Conflito;
import com.popcollection.api.common.DadosInvalidos;
import com.popcollection.api.common.NaoEncontrado;
import com.popcollection.api.common.Pagina;
import com.popcollection.api.foto.FotosSoltas;
import com.popcollection.api.profile.PerfilRespostas.Aviso;
import com.popcollection.api.profile.PerfilRespostas.CardDoPerfil;
import com.popcollection.api.profile.PerfilRespostas.Disponivel;
import com.popcollection.api.profile.PerfilRespostas.MeuPerfil;
import com.popcollection.api.profile.PerfilRespostas.Parte;
import com.popcollection.api.profile.PerfilRespostas.PerfilPublico;
import com.popcollection.api.profile.PerfilRespostas.PerfilVisitado;
import com.popcollection.api.profile.PerfilRespostas.Pessoa;

/** O meu perfil, os perfis das outras pessoas, quem segue quem e os avisos. */
@Service
public class PerfilService {

    /** Cards do perfil de alguém por chamada: a primeira página vem junto com o perfil. */
    static final int CARDS_POR_PAGINA = 120;
    /** Pessoas por página na pesquisa de colecionadores. */
    static final int PESSOAS_POR_PAGINA = 20;

    private final ProfileRepository perfis;
    private final PerfilConsultas consultas;
    private final Clock clock;
    private final ApplicationEventPublisher eventos;

    public PerfilService(ProfileRepository perfis, PerfilConsultas consultas, Clock clock, ApplicationEventPublisher eventos) {
        this.perfis = perfis;
        this.consultas = consultas;
        this.clock = clock;
        this.eventos = eventos;
    }

    @Transactional(readOnly = true)
    public MeuPerfil meu(UsuarioLogado u) {
        Profile p = perfis.findById(u.id()).orElseThrow(() -> new NaoEncontrado("Você ainda não criou seu perfil."));
        return MeuPerfil.de(p, consultas.seguidores(p.getId()), consultas.seguindo(p.getId()));
    }

    /** Cria o perfil da conta logada (a primeira tela depois do cadastro). */
    @Transactional
    public MeuPerfil criar(UsuarioLogado u, Map<String, Object> dados) {
        if (perfis.existsById(u.id())) {
            throw new Conflito("Você já tem um perfil.");
        }
        Profile p = new Profile(u.id(), OffsetDateTime.now(clock));
        PerfilCampos.CAMPOS.aplicar(p, dados);
        if (p.getUsername() == null || p.getDisplayName() == null) {
            throw DadosInvalidos.campo(p.getUsername() == null ? "username" : "display_name", "Preencha este campo.");
        }
        conferirUsername(p);
        return MeuPerfil.de(perfis.saveAndFlush(p), 0, 0);
    }

    /** Edita o meu perfil. Se a foto mudou, a antiga sai do Storage depois de salvar. */
    @Transactional
    public MeuPerfil alterar(UsuarioLogado u, Map<String, Object> alteracao) {
        Profile p = perfis.findById(u.id()).orElseThrow(() -> new NaoEncontrado("Você ainda não criou seu perfil."));
        String fotoAntes = p.getAvatarPath();
        PerfilCampos.CAMPOS.aplicar(p, alteracao);
        conferirUsername(p);
        Profile salvo = perfis.saveAndFlush(p);
        if (fotoAntes != null && !fotoAntes.equals(salvo.getAvatarPath())) {
            eventos.publishEvent(new FotosSoltas(u.id(), Set.of(fotoAntes)));
        }
        return MeuPerfil.de(salvo, consultas.seguidores(p.getId()), consultas.seguindo(p.getId()));
    }

    @Transactional(readOnly = true)
    public Disponivel disponivel(UsuarioLogado u, String username) {
        String s;
        try {
            s = PerfilCampos.username(username);
        } catch (ValorInvalido e) {
            throw DadosInvalidos.campo("username", e.getMessage());
        }
        return new Disponivel(s, !perfis.usernameEmUso(s, u.id()));
    }

    /** Perfil de alguém pelo @username: cabeçalho, e Binder e Wishlist só se estiverem visíveis. */
    @Transactional(readOnly = true)
    public PerfilVisitado visitar(UsuarioLogado u, String username) {
        PerfilPublico p = consultas.porUsername(u.id(), username)
                .orElseThrow(() -> new NaoEncontrado("Perfil não encontrado."));
        return new PerfilVisitado(p,
                p.binderVisible() ? parte(p.id(), "binder") : null,
                p.wishlistVisible() ? parte(p.id(), "wishlist") : null);
    }

    /** Mais cards do Binder ou da Wishlist de alguém, depois da primeira página que veio com o perfil. */
    @Transactional(readOnly = true)
    public Pagina<CardDoPerfil> cardsDoPerfil(UsuarioLogado u, String username, String parte, Integer pagina) {
        if (!"binder".equals(parte) && !"wishlist".equals(parte)) {
            throw DadosInvalidos.campo("parte", "Use binder ou wishlist.");
        }
        int n = Pagina.validar(pagina);
        PerfilPublico p = consultas.porUsername(u.id(), username)
                .orElseThrow(() -> new NaoEncontrado("Perfil não encontrado."));
        if (parte.equals("binder") ? !p.binderVisible() : !p.wishlistVisible()) {
            throw new NaoEncontrado("Essa parte do perfil não está visível.");
        }
        return Pagina.de(consultas.cards(p.id(), parte, n * CARDS_POR_PAGINA, CARDS_POR_PAGINA + 1), n, CARDS_POR_PAGINA);
    }

    /** Pesquisa de colecionadores, de {@value #PESSOAS_POR_PAGINA} em {@value #PESSOAS_POR_PAGINA}. */
    @Transactional(readOnly = true)
    public Pagina<Pessoa> pesquisar(UsuarioLogado u, String busca, Integer pagina) {
        if (busca == null || busca.strip().replaceFirst("^@+", "").length() < 2) {
            throw DadosInvalidos.campo("busca", "Digite pelo menos 2 letras.");
        }
        if (busca.length() > 60) {
            throw DadosInvalidos.campo("busca", "Use no máximo 60 caracteres.");
        }
        int n = Pagina.validar(pagina);
        return Pagina.de(consultas.pesquisar(u.id(), busca, n * PESSOAS_POR_PAGINA, PESSOAS_POR_PAGINA + 1), n, PESSOAS_POR_PAGINA);
    }

    @Transactional(readOnly = true)
    public List<Pessoa> lista(UsuarioLogado u, UUID perfil, boolean seguidores) {
        if (!perfis.existsById(perfil)) {
            throw new NaoEncontrado("Perfil não encontrado.");
        }
        return consultas.lista(u.id(), perfil, seguidores);
    }

    @Transactional
    public void seguir(UsuarioLogado u, UUID perfil) {
        if (perfil.equals(u.id())) {
            throw DadosInvalidos.campo("id", "Você não pode seguir a si mesmo.");
        }
        if (!perfis.existsById(u.id())) {
            throw new Conflito("Crie seu perfil antes de seguir alguém.");
        }
        if (!perfis.existsById(perfil)) {
            throw new NaoEncontrado("Perfil não encontrado.");
        }
        consultas.seguir(u.id(), perfil);
    }

    @Transactional
    public void deixarDeSeguir(UsuarioLogado u, UUID perfil) {
        consultas.deixarDeSeguir(u.id(), perfil);
    }

    @Transactional(readOnly = true)
    public List<Aviso> avisos(UsuarioLogado u) {
        return consultas.avisos(u.id());
    }

    @Transactional
    public void marcarAvisosComoLidos(UsuarioLogado u) {
        consultas.marcarAvisosComoLidos(u.id());
    }

    /** Binder ou Wishlist com as pastas e a primeira página de cards; o resto vem por {@link #cardsDoPerfil}. */
    private Parte parte(UUID dono, String escopo) {
        Pagina<CardDoPerfil> primeira = Pagina.de(consultas.cards(dono, escopo, 0, CARDS_POR_PAGINA + 1), 0, CARDS_POR_PAGINA);
        return new Parte(primeira.itens(), consultas.pastas(dono, escopo), primeira.temMais());
    }

    private void conferirUsername(Profile p) {
        if (perfis.usernameEmUso(p.getUsername(), p.getId())) {
            throw new Conflito("@" + p.getUsername() + " já está em uso.");
        }
    }
}
