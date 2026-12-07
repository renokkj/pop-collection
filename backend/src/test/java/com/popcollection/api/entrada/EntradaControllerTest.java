package com.popcollection.api.entrada;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.popcollection.api.auth.AuthAdminClient;
import com.popcollection.api.auth.AuthAdminClient.Sessao;
import com.popcollection.api.auth.FalhaAoEntrar;
import com.popcollection.api.auth.LoginEmDuasEtapas;
import com.popcollection.api.config.SecurityConfig;
import com.popcollection.api.profile.ProfileRepository;

/** Entrar pelo @username: sem login, sem revelar e-mail e sem dar para descobrir quem tem conta. */
@WebMvcTest(EntradaController.class)
@Import({SecurityConfig.class, EntradaService.class, TentativasDeEntrada.class})
class EntradaControllerTest {

    static final UUID LUNA = UUID.fromString("33333333-3333-3333-3333-333333333333");
    static final String EMAIL = "luna@exemplo.com";

    @Autowired
    MockMvc mvc;

    /** sem 2FA ligado (o mock responde "não"), como a maioria das contas */
    @MockitoBean
    LoginEmDuasEtapas duasEtapas;

    @MockitoBean
    ProfileRepository perfis;

    @MockitoBean
    AuthAdminClient auth;

    private org.springframework.test.web.servlet.ResultActions entrar(String usuario, String senha, String ip) throws Exception {
        return mvc.perform(post("/api/publico/entrar").contentType(MediaType.APPLICATION_JSON)
                .header("CF-Connecting-IP", ip)
                .content("{\"usuario\":\"" + usuario + "\",\"senha\":\"" + senha + "\"}"));
    }

    @Test
    void entraPeloUsernameSemLoginEDevolveSoASessao() throws Exception {
        given(perfis.idDoUsername("luna.pc")).willReturn(Optional.of(LUNA));
        given(auth.emailDe(LUNA)).willReturn(Optional.of(EMAIL));
        given(auth.entrarComSenha(EMAIL, "senha-123", "10.0.0.1")).willReturn(new Sessao("acesso", "renovar"));

        entrar("@Luna.PC", "senha-123", "10.0.0.1")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.access_token").value("acesso"))
                .andExpect(jsonPath("$.refresh_token").value("renovar"))
                .andExpect(content().string(not(containsString(EMAIL))));
    }

    @Test
    void usuarioQueNaoExisteESenhaErradaDaoAMesmaResposta() throws Exception {
        given(perfis.idDoUsername("luna.pc")).willReturn(Optional.of(LUNA));
        given(perfis.idDoUsername("ninguem")).willReturn(Optional.empty());
        given(auth.emailDe(any())).willReturn(Optional.empty());
        given(auth.emailDe(LUNA)).willReturn(Optional.of(EMAIL));
        given(auth.entrarComSenha(anyString(), anyString(), anyString()))
                .willThrow(new FalhaAoEntrar(FalhaAoEntrar.Motivo.SENHA_ERRADA));

        String errada = entrar("luna.pc", "errada-1", "10.0.0.2").andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        String ninguem = entrar("ninguem", "errada-1", "10.0.0.2").andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        org.assertj.core.api.Assertions.assertThat(ninguem).isEqualTo(errada).contains("Usuário ou senha incorretos.");
        // quem não existe também passa pelo Supabase, para demorar igual, mas nunca com o e-mail de alguém
        verify(auth, never()).entrarComSenha(eq(EMAIL), eq("errada-1"), eq("10.0.0.3"));
    }

    @Test
    void cincoSenhasErradasTravamOUsername() throws Exception {
        given(perfis.idDoUsername("luna.pc")).willReturn(Optional.of(LUNA));
        given(auth.emailDe(any())).willReturn(Optional.of(EMAIL));
        given(auth.entrarComSenha(anyString(), anyString(), anyString()))
                .willThrow(new FalhaAoEntrar(FalhaAoEntrar.Motivo.SENHA_ERRADA));
        for (int i = 0; i < TentativasDeEntrada.ERROS_POR_USUARIO; i++) {
            entrar("luna.pc", "errada-" + i, "10.1.0." + i).andExpect(status().isUnauthorized());
        }
        entrar("luna.pc", "senha-123", "10.2.0.1")
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.detail").value("Muitas tentativas. Espere alguns minutos e tente de novo."));
    }

    @Test
    void confereSeOUsernameEstaLivreNoCadastro() throws Exception {
        given(perfis.usernameEmUso(eq("luna.pc"), any())).willReturn(true);
        mvc.perform(get("/api/publico/usuario-disponivel").param("username", "@Luna.PC"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("luna.pc"))
                .andExpect(jsonPath("$.disponivel").value(false));
        mvc.perform(get("/api/publico/usuario-disponivel").param("username", "a"))
                .andExpect(status().isBadRequest());
    }
}
