package com.popcollection.api.common;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.popcollection.api.auth.LoginEmDuasEtapas;
import com.popcollection.api.config.SecurityConfig;
import com.popcollection.api.config.TamanhoMaximo;

import static org.assertj.core.api.Assertions.assertThat;

import org.slf4j.LoggerFactory;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.http.MockHttpInputMessage;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@WebMvcTest(ApiExceptionHandlerTest.ExemploController.class)
@Import({SecurityConfig.class, ApiExceptionHandler.class, ApiExceptionHandlerTest.ExemploController.class})
class ApiExceptionHandlerTest {

    @Autowired
    MockMvc mvc;

    /** sem 2FA ligado (o mock responde "não"), como a maioria das contas */
    @MockitoBean
    LoginEmDuasEtapas duasEtapas;

    @Test
    void dadosInvalidosViramErro400ComOsCampos() throws Exception {
        mvc.perform(post("/teste/cards").with(jwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\": \"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Dados inválidos"))
                .andExpect(jsonPath("$.campos.nome").value("O nome é obrigatório."));
    }

    @Test
    void erroInesperadoVira500EmPortuguesSemDetalhesDoCodigo() throws Exception {
        mvc.perform(get("/teste/quebrado").with(jwt()))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.title").value("Erro no servidor"))
                .andExpect(jsonPath("$.detail").value("Algo deu errado do nosso lado. Tente de novo em instantes."));
    }

    @Test
    void idForaDoFormatoViraErro400() throws Exception {
        mvc.perform(get("/teste/cards/nao-e-um-id").with(jwt()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Dados inválidos"));
    }

    @Test
    void rotaQueNaoExisteContinua404() throws Exception {
        mvc.perform(get("/teste/nao-existe").with(jwt()))
                .andExpect(status().isNotFound());
    }

    @Test
    void semLoginContinua401() throws Exception {
        mvc.perform(get("/teste/quebrado"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void pedidoAcimaDe1MbRecebe413() throws Exception {
        String grande = "{\"nome\": \"" + "a".repeat((int) TamanhoMaximo.MAXIMO) + "\"}";
        mvc.perform(post("/teste/cards").with(jwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(grande))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.detail").value("Os dados enviados são grandes demais."));
    }

    @Test
    void corpoSemTamanhoQuePassaDoLimiteTambemVira413() {
        var ex = new HttpMessageNotReadableException("leitura falhou", new TamanhoMaximo.CorpoGrandeDemais(),
                new MockHttpInputMessage(new byte[0]));

        ProblemDetail problem = new ApiExceptionHandler().handleJsonInvalido(ex);

        assertThat(problem.getStatus()).isEqualTo(413);
        assertThat(problem.getDetail()).isEqualTo(TamanhoMaximo.MENSAGEM);
    }

    @Test
    void tokenInvalidoRecebe401EVaiParaOLogDeSeguranca() throws Exception {
        ListAppender<ILoggingEvent> linhas = new ListAppender<>();
        linhas.start();
        Logger logger = (Logger) LoggerFactory.getLogger("SEGURANCA");
        logger.addAppender(linhas);
        try {
            mvc.perform(get("/teste/quebrado").header("Authorization", "Bearer nao-e-um-token"))
                    .andExpect(status().isUnauthorized());
            mvc.perform(get("/teste/quebrado"))
                    .andExpect(status().isUnauthorized());
        } finally {
            logger.detachAppender(linhas);
        }
        assertThat(linhas.list).hasSize(1);
        assertThat(linhas.list.get(0).getFormattedMessage())
                .startsWith("SEGURANCA evento=token-invalido ip=127.0.0.1 rota=/teste/quebrado");
    }

    record ExemploCard(@NotBlank(message = "O nome é obrigatório.") @Size(max = 120) String nome) {
    }

    @RestController
    static class ExemploController {
        @PostMapping("/teste/cards")
        ExemploCard criar(@Valid @RequestBody ExemploCard card) {
            return card;
        }

        @GetMapping("/teste/cards/{id}")
        String buscar(@PathVariable UUID id) {
            return id.toString();
        }

        @GetMapping("/teste/quebrado")
        String quebrado() {
            throw new IllegalStateException("detalhe interno que não pode sair");
        }
    }
}
