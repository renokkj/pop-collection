package com.popcollection.api.config;

import java.util.List;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Libera as chamadas do site (GitHub Pages e localhost) para os endpoints /api/**.
 * A regra fica no filtro de CORS do Spring Security (e não só no Spring MVC), para valer também nas
 * respostas dadas pelos filtros antes de chegar ao código: 429 (limite de chamadas) e 403 (falta o código
 * do login em duas etapas). Sem isso, o navegador esconderia essas respostas do site.
 */
@Configuration
@EnableConfigurationProperties(CorsProperties.class)
public class WebConfig {

    @Bean
    CorsConfigurationSource corsConfigurationSource(CorsProperties cors) {
        CorsConfiguration regra = new CorsConfiguration();
        regra.setAllowedOrigins(List.copyOf(cors.allowedOrigins()));
        regra.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
        regra.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        regra.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource fonte = new UrlBasedCorsConfigurationSource();
        fonte.registerCorsConfiguration("/api/**", regra);
        return fonte;
    }
}
