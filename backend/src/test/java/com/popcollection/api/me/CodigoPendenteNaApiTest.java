package com.popcollection.api.me;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.popcollection.api.auth.LoginEmDuasEtapas;
import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.config.SecurityConfig;

/** Login em duas etapas: com o 2FA ligado, só a senha (token aal1) não abre a API. */
@WebMvcTest(MeController.class)
@Import(SecurityConfig.class)
class CodigoPendenteNaApiTest {

    static final UUID ID = UUID.fromString("33333333-3333-3333-3333-333333333333");

    @Autowired
    MockMvc mvc;

    @MockitoBean
    LoginEmDuasEtapas duasEtapas;

    @MockitoBean
    MeService service;

    @MockitoBean
    ContaService conta;

    @Test
    void com2faESoASenhaRecebe403PedindoOCodigo() throws Exception {
        given(duasEtapas.ligado(ID)).willReturn(true);
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(ID.toString()).claim("aal", "aal1"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("2fa-pendente"))
                .andExpect(jsonPath("$.detail").value("Digite o código do app autenticador para continuar."));
    }

    @Test
    void com2faETokenSemAalTambemRecebe403() throws Exception {
        given(duasEtapas.ligado(ID)).willReturn(true);
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(ID.toString()))))
                .andExpect(status().isForbidden());
    }

    @Test
    void depoisDoCodigoAal2Passa() throws Exception {
        given(service.buscar(any(UsuarioLogado.class))).willReturn(new MeResponse(ID, "luna@exemplo.com", null));
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(ID.toString()).claim("aal", "aal2"))))
                .andExpect(status().isOk());
        // com o código já digitado, nem pergunta ao banco
        verify(duasEtapas, never()).ligado(any());
    }

    @Test
    void sem2faSoASenhaBasta() throws Exception {
        given(service.buscar(any(UsuarioLogado.class))).willReturn(new MeResponse(ID, "luna@exemplo.com", null));
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(ID.toString()).claim("aal", "aal1"))))
                .andExpect(status().isOk());
    }

    @Test
    void semConseguirConferirNaoDeixaPassar() throws Exception {
        given(duasEtapas.ligado(ID)).willThrow(new DataAccessResourceFailureException("banco fora"));
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(ID.toString()).claim("aal", "aal1"))))
                .andExpect(status().isServiceUnavailable());
    }
}
