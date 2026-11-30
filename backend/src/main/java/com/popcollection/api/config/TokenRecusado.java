package com.popcollection.api.config;

import java.io.IOException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint;
import org.springframework.security.web.AuthenticationEntryPoint;

import com.popcollection.api.common.LogDeSeguranca;

/**
 * Resposta 401 de sempre (a do Spring), e uma linha "SEGURANCA" quando veio um token que não vale
 * (assinatura errada, vencido, de outro projeto). Chamada sem token nenhum não vai para o log.
 */
class TokenRecusado implements AuthenticationEntryPoint {

    private final BearerTokenAuthenticationEntryPoint padrao = new BearerTokenAuthenticationEntryPoint();

    @Override
    public void commence(HttpServletRequest req, HttpServletResponse res, AuthenticationException ex) throws IOException {
        if (ex instanceof InvalidBearerTokenException) {
            LogDeSeguranca.registrar("token-invalido", "ip=" + LimiteDeChamadas.ip(req) + " rota=" + req.getRequestURI());
        }
        padrao.commence(req, res, ex);
    }
}
