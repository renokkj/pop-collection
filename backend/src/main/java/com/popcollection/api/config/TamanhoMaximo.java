package com.popcollection.api.config;

import java.io.IOException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

import com.popcollection.api.common.LogDeSeguranca;

/**
 * Nenhuma chamada traz mais que {@link #MAXIMO} bytes (um cadastro de 30 cards tem uns 15 KB).
 * Com Content-Length maior, a API responde 413 sem ler nada; sem Content-Length, para de ler no limite
 * e a leitura falha com {@link CorpoGrandeDemais}, que o ApiExceptionHandler também transforma em 413.
 */
public class TamanhoMaximo extends OncePerRequestFilter {

    public static final long MAXIMO = 1024 * 1024;
    public static final String MENSAGEM = "Os dados enviados são grandes demais.";
    private static final String CORPO = """
            {"type":"about:blank","title":"Pedido grande demais","status":413,"detail":"%s"}""".formatted(MENSAGEM);

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (req.getContentLengthLong() > MAXIMO) {
            LogDeSeguranca.registrar("pedido-grande", "bytes=" + req.getContentLengthLong() + " ip=" + LimiteDeChamadas.ip(req));
            recusar(res);
            return;
        }
        chain.doFilter(req.getContentLengthLong() < 0 ? new ComLimite(req) : req, res);
    }

    static void recusar(HttpServletResponse res) throws IOException {
        res.setStatus(413);
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        res.setCharacterEncoding("UTF-8");
        res.getWriter().write(CORPO);
    }

    /** A leitura passou do limite. É um IOException para atravessar o Jackson até o ApiExceptionHandler. */
    public static class CorpoGrandeDemais extends IOException {
        public CorpoGrandeDemais() {
            super(MENSAGEM);
        }
    }

    private static final class ComLimite extends HttpServletRequestWrapper {
        private ServletInputStream limitado;

        ComLimite(HttpServletRequest req) {
            super(req);
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            if (limitado == null) {
                limitado = new Contador(super.getInputStream());
            }
            return limitado;
        }
    }

    private static final class Contador extends ServletInputStream {
        private final ServletInputStream original;
        private long lidos;

        Contador(ServletInputStream original) {
            this.original = original;
        }

        @Override
        public int read() throws IOException {
            int b = original.read();
            if (b >= 0) {
                contar(1);
            }
            return b;
        }

        @Override
        public int read(byte[] buf, int ini, int tam) throws IOException {
            int n = original.read(buf, ini, tam);
            if (n > 0) {
                contar(n);
            }
            return n;
        }

        private void contar(int n) throws CorpoGrandeDemais {
            lidos += n;
            if (lidos > MAXIMO) {
                throw new CorpoGrandeDemais();
            }
        }

        @Override
        public boolean isFinished() {
            return original.isFinished();
        }

        @Override
        public boolean isReady() {
            return original.isReady();
        }

        @Override
        public void setReadListener(ReadListener listener) {
            original.setReadListener(listener);
        }
    }
}
