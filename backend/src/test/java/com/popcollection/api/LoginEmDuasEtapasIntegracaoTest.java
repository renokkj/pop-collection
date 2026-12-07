package com.popcollection.api;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.DriverManager;
import java.util.UUID;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/** Login em duas etapas com o banco de verdade: a função conta_com_2fa e o pop_api só com permissão para ela. */
@SpringBootTest
@AutoConfigureMockMvc
class LoginEmDuasEtapasIntegracaoTest extends BancoDeTeste {

    static final UUID COM_2FA = UUID.fromString("44444444-4444-4444-4444-444444444441");
    static final UUID COMECOU_A_LIGAR = UUID.fromString("44444444-4444-4444-4444-444444444442");
    static final UUID SEM_2FA = UUID.fromString("44444444-4444-4444-4444-444444444443");

    @Autowired
    MockMvc mvc;

    @BeforeAll
    static void criarContas() throws Exception {
        try (Connection c = DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute("""
                    insert into auth.users (id, email) values
                      ('%1$s', 'com2fa@exemplo.com'), ('%2$s', 'comecou@exemplo.com'), ('%3$s', 'sem2fa@exemplo.com')
                      on conflict do nothing;
                    insert into auth.mfa_factors (user_id, status) values ('%1$s', 'verified'), ('%2$s', 'unverified');
                    """.formatted(COM_2FA, COMECOU_A_LIGAR, SEM_2FA));
        }
    }

    @Test
    void contaCom2faSoComASenhaRecebe403() throws Exception {
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(COM_2FA.toString()).claim("aal", "aal1"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("2fa-pendente"));
    }

    @Test
    void oSiteConsegueLerA403ParaPedirOCodigo() throws Exception {
        // sem o cabeçalho de CORS, o navegador esconderia a resposta e o site não saberia que falta o código
        mvc.perform(get("/api/me").header("Origin", "https://renokkj.github.io")
                        .with(jwt().jwt(j -> j.subject(COM_2FA.toString()).claim("aal", "aal1"))))
                .andExpect(status().isForbidden())
                .andExpect(header().string("Access-Control-Allow-Origin", "https://renokkj.github.io"));
    }

    @Test
    void contaCom2faDepoisDoCodigoEntra() throws Exception {
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(COM_2FA.toString()).claim("aal", "aal2"))))
                .andExpect(status().isOk());
    }

    @Test
    void appAutenticadorAindaNaoConfirmadoNaoConta() throws Exception {
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(COMECOU_A_LIGAR.toString()).claim("aal", "aal1"))))
                .andExpect(status().isOk());
    }

    @Test
    void contaSem2faEntraSoComASenha() throws Exception {
        mvc.perform(get("/api/me").with(jwt().jwt(j -> j.subject(SEM_2FA.toString()).claim("aal", "aal1"))))
                .andExpect(status().isOk());
    }
}
