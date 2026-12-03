package com.popcollection.api.entrada;

import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.popcollection.api.auth.AuthAdminClient;
import com.popcollection.api.auth.AuthAdminClient.Sessao;
import com.popcollection.api.auth.FalhaAoEntrar;
import com.popcollection.api.common.Campos.ValorInvalido;
import com.popcollection.api.common.DadosInvalidos;
import com.popcollection.api.profile.PerfilCampos;
import com.popcollection.api.profile.PerfilRespostas.Disponivel;
import com.popcollection.api.profile.ProfileRepository;

/**
 * Entrar pelo @username, sem o site nunca ver o e-mail de ninguém:
 * a API acha a conta dona do @username, pega o e-mail dela no Supabase (com a chave secreta)
 * e confere a senha lá. Só a sessão volta para o site, e só se a senha estiver certa.
 *
 * <p>Para não dar para descobrir quem tem conta: usuário que não existe e senha errada dão a mesma resposta,
 * e os dois caminhos fazem os mesmos pedidos ao Supabase (com um e-mail que não existe), para demorarem igual.
 */
@Service
public class EntradaService {

    private static final UUID NINGUEM = new UUID(0, 0);

    private final ProfileRepository perfis;
    private final AuthAdminClient auth;
    private final TentativasDeEntrada tentativas;

    public EntradaService(ProfileRepository perfis, AuthAdminClient auth, TentativasDeEntrada tentativas) {
        this.perfis = perfis;
        this.auth = auth;
        this.tentativas = tentativas;
    }

    public Sessao entrar(String usuario, String senha, String ip) {
        String chave = chave(usuario);
        if (senha == null || senha.isEmpty() || senha.length() > 200) {
            throw new FalhaAoEntrar(FalhaAoEntrar.Motivo.SENHA_ERRADA);
        }
        tentativas.conferir(ip, chave);

        Optional<UUID> id = valido(chave) ? perfis.idDoUsername(chave) : Optional.empty();
        // mesmo sem conta, pede um e-mail ao Supabase e confere uma senha, para a resposta demorar igual
        Optional<String> email = auth.emailDe(id.orElseGet(UUID::randomUUID));
        if (id.isEmpty()) {
            email = Optional.empty();
        }
        String alvo = email.orElseGet(() -> "ninguem-" + UUID.randomUUID() + "@pop-collection.invalid");
        try {
            Sessao sessao = auth.entrarComSenha(alvo, senha, ip);
            if (email.isEmpty()) {
                // não deveria acontecer (o e-mail inventado não tem conta), mas por garantia
                throw new FalhaAoEntrar(FalhaAoEntrar.Motivo.SENHA_ERRADA);
            }
            tentativas.acertou(chave);
            return sessao;
        } catch (FalhaAoEntrar e) {
            if (e.motivo() == FalhaAoEntrar.Motivo.SENHA_ERRADA) {
                tentativas.errou(chave, ip);
            }
            throw e;
        }
    }

    /** No cadastro, antes de ter conta: o @username escolhido está livre? */
    public Disponivel disponivel(String username) {
        String s;
        try {
            s = PerfilCampos.username(username);
        } catch (ValorInvalido e) {
            throw DadosInvalidos.campo("username", e.getMessage());
        }
        return new Disponivel(s, !perfis.usernameEmUso(s, NINGUEM));
    }

    /** Minúsculo, sem @ e sem espaços; cortado em 40 letras para o contador não guardar textos enormes. */
    static String chave(String usuario) {
        String s = usuario == null ? "" : usuario.trim().toLowerCase(Locale.ROOT).replaceFirst("^@+", "");
        return s.length() > 40 ? s.substring(0, 40) : s;
    }

    private static boolean valido(String chave) {
        try {
            PerfilCampos.username(chave);
            return true;
        } catch (ValorInvalido e) {
            return false;
        }
    }
}
