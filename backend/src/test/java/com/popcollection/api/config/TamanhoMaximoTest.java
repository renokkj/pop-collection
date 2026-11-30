package com.popcollection.api.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class TamanhoMaximoTest {

    final TamanhoMaximo filtro = new TamanhoMaximo();

    @Test
    void contentLengthAcimaDoLimiteRecebe413SemPassarAdiante() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/cards/lote");
        req.setContent(new byte[(int) TamanhoMaximo.MAXIMO + 1]);
        MockHttpServletResponse res = new MockHttpServletResponse();
        boolean[] passou = {false};

        filtro.doFilter(req, res, (rq, rs) -> passou[0] = true);

        assertThat(passou[0]).isFalse();
        assertThat(res.getStatus()).isEqualTo(413);
        assertThat(res.getContentType()).startsWith("application/problem+json");
        assertThat(res.getContentAsString()).contains("\"detail\":\"" + TamanhoMaximo.MENSAGEM + "\"");
    }

    @Test
    void pedidoNoLimitePassaInteiro() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/cards/lote");
        req.setContent(new byte[(int) TamanhoMaximo.MAXIMO]);
        long[] lidos = {0};

        filtro.doFilter(req, new MockHttpServletResponse(), (rq, rs) -> lidos[0] = rq.getInputStream().readAllBytes().length);

        assertThat(lidos[0]).isEqualTo(TamanhoMaximo.MAXIMO);
    }

    @Test
    void semContentLengthParaDeLerNoLimite() throws Exception {
        MockHttpServletRequest req = new SemTamanho(new byte[(int) TamanhoMaximo.MAXIMO + 10]);

        assertThatThrownBy(() -> filtro.doFilter(req, new MockHttpServletResponse(),
                (rq, rs) -> rq.getInputStream().readAllBytes()))
                .isInstanceOf(TamanhoMaximo.CorpoGrandeDemais.class);
    }

    @Test
    void semContentLengthPequenoPassa() throws Exception {
        MockHttpServletRequest req = new SemTamanho("{\"a\":1}".getBytes());
        String[] lido = {null};

        filtro.doFilter(req, new MockHttpServletResponse(), (rq, rs) -> {
            var in = rq.getInputStream();
            int primeiro = in.read();
            lido[0] = (char) primeiro + new String(in.readAllBytes());
            assertThat(in.isFinished()).isTrue();
            assertThat(in.isReady()).isTrue();
        });

        assertThat(lido[0]).isEqualTo("{\"a\":1}");
    }

    /** Como uma chamada "chunked": o corpo chega sem dizer o tamanho antes. */
    static final class SemTamanho extends MockHttpServletRequest {
        SemTamanho(byte[] corpo) {
            super("POST", "/api/cards/lote");
            setContent(corpo);
        }

        @Override
        public long getContentLengthLong() {
            return -1;
        }

        @Override
        public int getContentLength() {
            return -1;
        }
    }
}
