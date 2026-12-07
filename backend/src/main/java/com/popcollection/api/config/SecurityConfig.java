package com.popcollection.api.config;

import java.time.Clock;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.filter.CorsFilter;

import com.popcollection.api.auth.LoginEmDuasEtapas;
import com.popcollection.api.auth.SupabaseJwt;
import com.popcollection.api.auth.SupabaseProperties;

/**
 * Quem pode chamar o quê: status, saúde, Swagger e /api/publico/** (entrar pelo @username e conferir
 * se um @username está livre no cadastro) são públicos; todo o resto exige o token de login do Supabase.
 * Antes de tudo (depois do CORS), o {@link TamanhoMaximo} recusa pedidos acima de 1 MB.
 * Depois de ler o token, o {@link LimiteDeChamadas} confere se a conta (ou o IP, sem login) não passou do limite,
 * e o {@link CodigoPendente} barra quem ligou o login em duas etapas e ainda não digitou o código.
 */
@Configuration
@EnableConfigurationProperties({SupabaseProperties.class, LimiteProperties.class})
public class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http, ObjectProvider<LimiteProperties> limite,
            ObjectProvider<Clock> relogio, LoginEmDuasEtapas duasEtapas) throws Exception {
        http
                .cors(Customizer.withDefaults())
                // sem cookies nem sessão: cada chamada traz o próprio token, então CSRF não se aplica
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // o Cache-Control das respostas da API fica com o CacheConfig (ETag + "private, no-cache")
                .headers(h -> h.cacheControl(c -> c.disable()))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/status", "/actuator/health/**",
                                "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**", "/api/publico/**").permitAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(rs -> rs.jwt(Customizer.withDefaults())
                        .authenticationEntryPoint(new TokenRecusado()))
                .addFilterAfter(new TamanhoMaximo(), CorsFilter.class)
                .addFilterAfter(new LimiteDeChamadas(limite.getIfAvailable(LimiteProperties::padrao),
                        relogio.getIfAvailable(Clock::systemUTC)), BearerTokenAuthenticationFilter.class)
                .addFilterAfter(new CodigoPendente(duasEtapas), LimiteDeChamadas.class);
        return http.build();
    }

    @Bean
    JwtDecoder jwtDecoder(SupabaseProperties supabase) {
        return SupabaseJwt.decoder(supabase);
    }
}
