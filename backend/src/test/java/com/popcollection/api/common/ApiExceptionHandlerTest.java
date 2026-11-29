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

import com.popcollection.api.config.SecurityConfig;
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
