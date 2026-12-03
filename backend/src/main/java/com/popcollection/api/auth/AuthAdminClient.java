package com.popcollection.api.auth;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Fala com a parte de administração do login do Supabase (Auth), usando a chave secreta do projeto.
 * Serve para excluir a conta de quem pediu e para entrar pelo @username (a API descobre o e-mail
 * da conta e confere a senha no Supabase, sem nunca mandar o e-mail para o site). O site nunca tem essa chave.
 */
@Component
public class AuthAdminClient {

    private final RestClient http;
    private final boolean configurado;

    @Autowired
    public AuthAdminClient(SupabaseProperties supabase) {
        this(supabase, RestClient.builder().requestFactory(fabrica()));
    }

    AuthAdminClient(SupabaseProperties supabase, RestClient.Builder builder) {
        this.configurado = supabase.temChaveSecreta();
        this.http = builder
                .baseUrl(supabase.issuer())
                .defaultHeaders(h -> {
                    if (configurado) {
                        h.set("apikey", supabase.secretKey());
                        h.setBearerAuth(supabase.secretKey());
                    }
                })
                .build();
    }

    public boolean configurado() {
        return configurado;
    }

    /**
     * Apaga a conta de login. O banco apaga junto, sozinho (on delete cascade), os cards, grupos,
     * pastas, o perfil, os seguidores e os avisos dela. Conta que já não existe não dá erro.
     */
    public void apagarUsuario(UUID id) {
        if (!configurado) {
            throw new ContaIndisponivel("A exclusão de conta ainda não está ligada na API (falta a chave SUPABASE_SECRET_KEY).");
        }
        try {
            http.delete().uri("/admin/users/{id}", id).retrieve().toBodilessEntity();
        } catch (HttpClientErrorException.NotFound e) {
            // já foi apagada
        } catch (RestClientException e) {
            throw new ContaIndisponivel("O login do Supabase não respondeu. Tente de novo.", e);
        }
    }

    /**
     * E-mail da conta, ou vazio se ela não existe. Só para o login pelo @username: o e-mail nunca sai da API.
     */
    public Optional<String> emailDe(UUID id) {
        exigirChave();
        try {
            Map<?, ?> conta = http.get().uri("/admin/users/{id}", id).retrieve().body(Map.class);
            return conta != null && conta.get("email") instanceof String email && !email.isBlank()
                    ? Optional.of(email) : Optional.empty();
        } catch (HttpClientErrorException.NotFound e) {
            return Optional.empty();
        } catch (RestClientException e) {
            throw new ContaIndisponivel("O login do Supabase não respondeu. Tente de novo.", e);
        }
    }

    /**
     * Confere e-mail e senha no Supabase (o mesmo pedido que o site faz no login por e-mail) e devolve a sessão.
     * {@code ip} é o IP de quem está entrando: vai no cabeçalho {@code Sb-Forwarded-For} para o limite de
     * tentativas do Supabase contar por pessoa, e não somar todo mundo no IP da API. O Supabase só aceita esse
     * cabeçalho com a chave secreta e com "IP Address Forwarding" ligado em Authentication → Rate Limits.
     */
    public Sessao entrarComSenha(String email, String senha, String ip) {
        exigirChave();
        try {
            Map<?, ?> r = http.post().uri("/token?grant_type=password")
                    .contentType(MediaType.APPLICATION_JSON)
                    .headers(h -> {
                        if (ip != null && !ip.isBlank()) {
                            h.set("Sb-Forwarded-For", ip);
                        }
                    })
                    .body(Map.of("email", email, "password", senha))
                    .retrieve().body(Map.class);
            if (r != null && r.get("access_token") instanceof String acesso && r.get("refresh_token") instanceof String renovar) {
                return new Sessao(acesso, renovar);
            }
            throw new ContaIndisponivel("O login do Supabase respondeu num formato inesperado. Tente de novo.");
        } catch (HttpClientErrorException e) {
            if (e.getStatusCode().isSameCodeAs(HttpStatus.TOO_MANY_REQUESTS)) {
                throw new FalhaAoEntrar(FalhaAoEntrar.Motivo.MUITAS_TENTATIVAS);
            }
            String corpo = e.getResponseBodyAsString();
            if (corpo.contains("email_not_confirmed") || corpo.contains("Email not confirmed")) {
                throw new FalhaAoEntrar(FalhaAoEntrar.Motivo.EMAIL_NAO_CONFIRMADO);
            }
            if (e.getStatusCode().value() == 400 || e.getStatusCode().value() == 401 || e.getStatusCode().value() == 422) {
                throw new FalhaAoEntrar(FalhaAoEntrar.Motivo.SENHA_ERRADA);
            }
            throw new ContaIndisponivel("O login do Supabase não respondeu. Tente de novo.", e);
        } catch (RestClientException e) {
            throw new ContaIndisponivel("O login do Supabase não respondeu. Tente de novo.", e);
        }
    }

    /** O que o site precisa para abrir a sessão (supabase.auth.setSession). */
    public record Sessao(String access_token, String refresh_token) {
    }

    private void exigirChave() {
        if (!configurado) {
            throw new ContaIndisponivel("Entrar pelo nome de usuário ainda não está ligado na API (falta a chave SUPABASE_SECRET_KEY).");
        }
    }

    private static JdkClientHttpRequestFactory fabrica() {
        HttpClient cliente = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        JdkClientHttpRequestFactory f = new JdkClientHttpRequestFactory(cliente);
        f.setReadTimeout(Duration.ofSeconds(15));
        return f;
    }
}
