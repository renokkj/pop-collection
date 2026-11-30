package com.popcollection.api.auth;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Fala com a parte de administração do login do Supabase (Auth), usando a chave secreta do projeto.
 * Só serve para excluir a conta de quem pediu; o site nunca tem essa chave.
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

    private static JdkClientHttpRequestFactory fabrica() {
        HttpClient cliente = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        JdkClientHttpRequestFactory f = new JdkClientHttpRequestFactory(cliente);
        f.setReadTimeout(Duration.ofSeconds(15));
        return f;
    }
}
