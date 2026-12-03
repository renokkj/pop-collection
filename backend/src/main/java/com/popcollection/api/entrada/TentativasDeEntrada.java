package com.popcollection.api.entrada;

import java.time.Clock;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.popcollection.api.auth.FalhaAoEntrar;
import com.popcollection.api.common.LogDeSeguranca;

/**
 * Freio contra quem tenta adivinhar senhas pelo @username, além do limite geral de chamadas:
 * <ul>
 * <li>por IP: no máximo {@value #POR_IP_POR_MINUTO} tentativas por minuto;</li>
 * <li>por nome de usuário: depois de {@value #ERROS_POR_USUARIO} senhas erradas, esse @username fica
 * {@value #JANELA_MINUTOS} minutos sem poder tentar (de qualquer IP).</li>
 * </ul>
 * O nome de usuário conta mesmo quando não existe conta com ele, então a resposta é igual para quem existe e
 * para quem não existe. Os contadores ficam na memória (a API roda numa máquina só).
 */
@Component
public class TentativasDeEntrada {

    static final int POR_IP_POR_MINUTO = 10;
    static final int ERROS_POR_USUARIO = 5;
    static final int JANELA_MINUTOS = 15;
    private static final int LIMPAR_ACIMA_DE = 5_000;

    private final Clock relogio;
    private final Map<String, Contador> porIp = new ConcurrentHashMap<>();
    private final Map<String, Contador> errosPorUsuario = new ConcurrentHashMap<>();

    @Autowired
    public TentativasDeEntrada(ObjectProvider<Clock> relogio) {
        this(relogio.getIfAvailable(Clock::systemUTC));
    }

    TentativasDeEntrada(Clock relogio) {
        this.relogio = relogio;
    }

    /** Conta mais uma tentativa e recusa (429) se o IP ou o @username passaram do limite. */
    public void conferir(String ip, String usuario) {
        long minuto = relogio.millis() / 60_000;
        limpar(porIp, minuto);
        Contador c = porIp.compute(ip, (k, atual) -> atual == null || atual.janela != minuto
                ? new Contador(minuto, 1) : new Contador(minuto, atual.usadas + 1));
        if (c.usadas > POR_IP_POR_MINUTO) {
            if (c.usadas == POR_IP_POR_MINUTO + 1) {
                LogDeSeguranca.registrar("entrar-limite", ip);
            }
            throw new FalhaAoEntrar(FalhaAoEntrar.Motivo.MUITAS_TENTATIVAS);
        }
        Contador erros = errosPorUsuario.get(usuario);
        if (erros != null && erros.janela == janela() && erros.usadas >= ERROS_POR_USUARIO) {
            throw new FalhaAoEntrar(FalhaAoEntrar.Motivo.MUITAS_TENTATIVAS);
        }
    }

    /** Senha errada (ou usuário que não existe) para esse @username. */
    public void errou(String usuario, String ip) {
        long janela = janela();
        limpar(errosPorUsuario, janela);
        Contador c = errosPorUsuario.compute(usuario, (k, atual) -> atual == null || atual.janela != janela
                ? new Contador(janela, 1) : new Contador(janela, atual.usadas + 1));
        if (c.usadas == ERROS_POR_USUARIO) {
            LogDeSeguranca.registrar("entrar-bloqueado", ip);
        }
    }

    /** Entrou: as senhas erradas de antes deixam de contar. */
    public void acertou(String usuario) {
        errosPorUsuario.remove(usuario);
    }

    private long janela() {
        return relogio.millis() / (JANELA_MINUTOS * 60_000L);
    }

    private static void limpar(Map<String, Contador> mapa, long atual) {
        if (mapa.size() > LIMPAR_ACIMA_DE) {
            mapa.values().removeIf(c -> c.janela < atual);
        }
    }

    private record Contador(long janela, int usadas) {
    }
}
