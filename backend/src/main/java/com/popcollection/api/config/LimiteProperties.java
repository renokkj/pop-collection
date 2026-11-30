package com.popcollection.api.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Quantas chamadas cabem em um minuto antes da API responder 429 ("muitas chamadas").
 * Vem de {@code pop.limite.*} no application.yml; zero ou vazio usa o valor padrão.
 *
 * @param porMinuto           todas as chamadas de uma conta logada
 * @param gravacoesPorMinuto  só as que gravam algo (POST, PUT, PATCH, DELETE), sem contar o envio de fotos
 * @param fotosPorMinuto      envios de foto (POST /api/fotos/envio)
 * @param publicoPorMinuto    chamadas sem login (status, saúde, Swagger), contadas por endereço IP
 */
@ConfigurationProperties(prefix = "pop.limite")
public record LimiteProperties(int porMinuto, int gravacoesPorMinuto, int fotosPorMinuto, int publicoPorMinuto) {

    public LimiteProperties {
        porMinuto = porMinuto > 0 ? porMinuto : 180;
        gravacoesPorMinuto = gravacoesPorMinuto > 0 ? gravacoesPorMinuto : 60;
        fotosPorMinuto = fotosPorMinuto > 0 ? fotosPorMinuto : 60;
        publicoPorMinuto = publicoPorMinuto > 0 ? publicoPorMinuto : 60;
    }

    public static LimiteProperties padrao() {
        return new LimiteProperties(0, 0, 0, 0);
    }
}
