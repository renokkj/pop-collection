package com.popcollection.api.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Dados do projeto Supabase usados para conferir o login.
 *
 * @param url       endereço do projeto, ex.: https://abcd.supabase.co (é público)
 * @param jwtSecret só para projetos com a chave antiga "JWT secret" (HS256); vazio nos projetos
 *                  com chaves de assinatura novas, em que a API usa as chaves públicas do Supabase
 * @param secretKey chave secreta do projeto (Project Settings → API Keys → Secret keys), usada só pela API
 *                  para falar com o Storage das fotos. Fica no painel do Render, nunca no GitHub.
 */
@ConfigurationProperties(prefix = "pop.supabase")
public record SupabaseProperties(String url, String jwtSecret, String secretKey) {

    /** Quem emite os tokens de login: {@code <url>/auth/v1}. */
    public String issuer() {
        return url.replaceAll("/+$", "") + "/auth/v1";
    }

    public String jwkSetUri() {
        return issuer() + "/.well-known/jwks.json";
    }

    /** Endereço da API do Storage: {@code <url>/storage/v1}. */
    public String storageUrl() {
        return url.replaceAll("/+$", "") + "/storage/v1";
    }

    public boolean temChaveSecreta() {
        return secretKey != null && !secretKey.isBlank();
    }

    public boolean usaSegredoAntigo() {
        return jwtSecret != null && !jwtSecret.isBlank();
    }
}
