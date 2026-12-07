package com.popcollection.api.me;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.popcollection.api.auth.LoginEmDuasEtapas;
import com.popcollection.api.auth.UsuarioLogado;
import com.popcollection.api.config.SecurityConfig;

/** Confere que o limite de chamadas está ligado de verdade na API, depois do login. */
@WebMvcTest(MeController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = "pop.limite.por-minuto=2")
class LimiteNaApiTest {

    static final UUID ID = UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Autowired
    MockMvc mvc;

    /** sem 2FA ligado (o mock responde "não"), como a maioria das contas */
    @MockitoBean
    LoginEmDuasEtapas duasEtapas;

    @MockitoBean
    MeService service;

    @MockitoBean
    ContaService conta;

    @Test
    void terceiraChamadaNoMesmoMinutoRecebe429EmPortugues() throws Exception {
        given(service.buscar(any(UsuarioLogado.class)))
                .willReturn(new MeResponse(ID, "luna@exemplo.com", null));
        var luna = jwt().jwt(j -> j.subject(ID.toString()));

        mvc.perform(get("/api/me").with(luna)).andExpect(status().isOk());
        mvc.perform(get("/api/me").with(luna)).andExpect(status().isOk());
        mvc.perform(get("/api/me").with(luna))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.title").value("Muitas chamadas"))
                .andExpect(jsonPath("$.detail").value("Muitas chamadas seguidas. Espere alguns segundos e tente de novo."));
    }
}
