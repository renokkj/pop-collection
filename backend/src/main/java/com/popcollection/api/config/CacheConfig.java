package com.popcollection.api.config;

import java.io.IOException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.filter.ShallowEtagHeaderFilter;

/**
 * Cache das respostas no navegador, sem nunca mostrar dado velho:
 * cada GET da API sai com uma "impressão digital" (ETag) do conteúdo e {@code Cache-Control: private, no-cache}.
 * Na próxima vez, o navegador pergunta "mudou?" (If-None-Match); se não mudou, a API responde 304 sem corpo
 * e o navegador usa a cópia que já tem. Gravações (POST, PATCH, PUT, DELETE) saem com {@code no-store}.
 * "private" garante que só o navegador da própria pessoa guarda a resposta, nunca um cache no meio do caminho.
 */
@Configuration
public class CacheConfig {

    static final String GET_DA_API = "private, no-cache";
    static final String SEM_CACHE = "no-store";

    @Bean
    FilterRegistrationBean<OncePerRequestFilter> cacheControl() {
        FilterRegistrationBean<OncePerRequestFilter> r = new FilterRegistrationBean<>(new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                    throws ServletException, IOException {
                boolean leitura = "GET".equals(req.getMethod()) || "HEAD".equals(req.getMethod());
                res.setHeader(HttpHeaders.CACHE_CONTROL, leitura ? GET_DA_API : SEM_CACHE);
                chain.doFilter(req, res);
            }
        });
        r.addUrlPatterns("/api/*");
        r.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return r;
    }

    @Bean
    FilterRegistrationBean<ShallowEtagHeaderFilter> etag() {
        FilterRegistrationBean<ShallowEtagHeaderFilter> r = new FilterRegistrationBean<>(new ShallowEtagHeaderFilter());
        r.addUrlPatterns("/api/*");
        return r;
    }
}
