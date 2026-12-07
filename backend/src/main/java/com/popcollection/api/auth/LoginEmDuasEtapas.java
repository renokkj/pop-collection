package com.popcollection.api.auth;

import java.time.Clock;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Diz se a conta ligou o login em duas etapas (um app autenticador com código de 6 dígitos, o "TOTP" do Supabase).
 * Quem confere é a função {@code public.conta_com_2fa} do banco (supabase/schema.sql), que olha só a
 * tabela auth.mfa_factors e devolve sim ou não: a API continua sem acesso às contas.
 *
 * <p>A resposta fica guardada um pouco, para não perguntar ao banco a cada chamada:
 * "sim" por {@value #SIM_SEGUNDOS} s e "não" por só {@value #NAO_SEGUNDOS} s. Assim, depois de ligar
 * o 2FA, um token antigo sem o código para de valer em no máximo {@value #NAO_SEGUNDOS} segundos.
 */
@Component
public class LoginEmDuasEtapas {

    static final int SIM_SEGUNDOS = 300;
    static final int NAO_SEGUNDOS = 30;
    private static final int LIMPAR_ACIMA_DE = 5_000;

    private final JdbcTemplate jdbc;
    private final Clock relogio;
    private final Map<UUID, Resposta> guardadas = new ConcurrentHashMap<>();

    public LoginEmDuasEtapas(JdbcTemplate jdbc, Clock relogio) {
        this.jdbc = jdbc;
        this.relogio = relogio;
    }

    public boolean ligado(UUID conta) {
        long agora = relogio.millis();
        Resposta r = guardadas.get(conta);
        if (r != null && r.ate() > agora) {
            return r.ligado();
        }
        boolean ligado = Boolean.TRUE.equals(jdbc.queryForObject("select public.conta_com_2fa(?)", Boolean.class, conta));
        if (guardadas.size() > LIMPAR_ACIMA_DE) {
            guardadas.values().removeIf(x -> x.ate() <= agora);
        }
        guardadas.put(conta, new Resposta(ligado, agora + 1000L * (ligado ? SIM_SEGUNDOS : NAO_SEGUNDOS)));
        return ligado;
    }

    private record Resposta(boolean ligado, long ate) {
    }
}
