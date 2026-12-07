package com.popcollection.api.status;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.popcollection.api.auth.LoginEmDuasEtapas;
import com.popcollection.api.config.ClockConfig;
import com.popcollection.api.config.SecurityConfig;

@WebMvcTest(StatusController.class)
@Import({SecurityConfig.class, StatusControllerTest.FixedClock.class})
class StatusControllerTest {

    @Autowired
    MockMvc mvc;

    /** sem 2FA ligado (o mock responde "não"), como a maioria das contas */
    @MockitoBean
    LoginEmDuasEtapas duasEtapas;

    @Test
    void publicoSemLoginComHorarioDeBrasilia() throws Exception {
        mvc.perform(get("/api/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.app").value("Pop Collection API"))
                .andExpect(jsonPath("$.versao").isNotEmpty())
                .andExpect(jsonPath("$.horario").value("2026-11-27T09:00:00-03:00"));
    }

    @TestConfiguration
    static class FixedClock {
        @Bean
        Clock clock() {
            return Clock.fixed(Instant.parse("2026-11-27T12:00:00Z"), ClockConfig.FUSO_BRASIL);
        }
    }
}
