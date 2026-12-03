package com.popcollection.api.common;

import java.util.LinkedHashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.ErrorResponse;

import com.popcollection.api.auth.ContaIndisponivel;
import com.popcollection.api.auth.FalhaAoEntrar;
import com.popcollection.api.config.TamanhoMaximo;
import com.popcollection.api.foto.FotosIndisponiveis;

/**
 * Deixa todos os erros da API no mesmo formato (RFC 9457, "problem details"),
 * com mensagens em português que o site pode mostrar direto.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fields = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(error -> fields.putIfAbsent(error.getField(), error.getDefaultMessage()));

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Alguns campos não estão certos.");
        problem.setTitle("Dados inválidos");
        problem.setProperty("campos", fields);
        return problem;
    }

    @ExceptionHandler(DadosInvalidos.class)
    ProblemDetail handleDadosInvalidos(DadosInvalidos ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Alguns campos não estão certos.");
        problem.setTitle("Dados inválidos");
        problem.setProperty("campos", ex.campos());
        return problem;
    }

    @ExceptionHandler(NaoEncontrado.class)
    ProblemDetail handleNaoEncontrado(NaoEncontrado ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Não encontrado");
        return problem;
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ProblemDetail handleJsonInvalido(HttpMessageNotReadableException ex) {
        for (Throwable t = ex; t != null; t = t.getCause()) {
            if (t instanceof TamanhoMaximo.CorpoGrandeDemais) {
                LogDeSeguranca.registrar("pedido-grande", "sem Content-Length");
                ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONTENT_TOO_LARGE, TamanhoMaximo.MENSAGEM);
                problem.setTitle("Pedido grande demais");
                return problem;
            }
        }
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "O corpo do pedido não é um JSON no formato esperado.");
        problem.setTitle("JSON inválido");
        return problem;
    }

    @ExceptionHandler(Conflito.class)
    ProblemDetail handleConflito(Conflito ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Conflito");
        return problem;
    }

    @ExceptionHandler(FotosIndisponiveis.class)
    ProblemDetail handleFotos(FotosIndisponiveis ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
        problem.setTitle("Fotos indisponíveis");
        return problem;
    }

    @ExceptionHandler(ContaIndisponivel.class)
    ProblemDetail handleConta(ContaIndisponivel ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
        problem.setTitle("Conta indisponível");
        return problem;
    }

    /** Entrar pelo @username: a mesma mensagem para usuário que não existe e para senha errada. */
    @ExceptionHandler(FalhaAoEntrar.class)
    ResponseEntity<ProblemDetail> handleEntrar(FalhaAoEntrar ex) {
        return switch (ex.motivo()) {
            case SENHA_ERRADA -> {
                ProblemDetail p = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Usuário ou senha incorretos.");
                p.setTitle("Não deu para entrar");
                yield ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(p);
            }
            case EMAIL_NAO_CONFIRMADO -> {
                ProblemDetail p = ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN,
                        "Confirme seu e-mail pelo link que enviamos antes de entrar.");
                p.setTitle("E-mail não confirmado");
                yield ResponseEntity.status(HttpStatus.FORBIDDEN).body(p);
            }
            case MUITAS_TENTATIVAS -> {
                ProblemDetail p = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS,
                        "Muitas tentativas. Espere alguns minutos e tente de novo.");
                p.setTitle("Muitas tentativas");
                yield ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).header("Retry-After", "60").body(p);
            }
        };
    }

    /** Última barreira: uma regra do banco recusou os dados (a API confere antes, então é raro). */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail handleBanco(DataIntegrityViolationException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT, "O banco não aceitou esses dados.");
        problem.setTitle("Dados recusados");
        return problem;
    }

    /** Um valor do endereço no formato errado, por exemplo um id que não é um UUID. */
    @ExceptionHandler(TypeMismatchException.class)
    ProblemDetail handleTipoErrado(TypeMismatchException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Algum valor do pedido não está no formato certo.");
        problem.setTitle("Dados inválidos");
        return problem;
    }

    /**
     * Qualquer outro erro. Os do próprio Spring (rota que não existe, método errado...) mantêm o código
     * de sempre; os de login seguem para o Spring Security. O resto é um erro nosso: vai inteiro para o
     * log, e o site recebe só uma mensagem em português, sem detalhes do código.
     */
    @ExceptionHandler(Exception.class)
    ResponseEntity<ProblemDetail> handleInesperado(Exception ex) throws Exception {
        if (ex instanceof AccessDeniedException || ex instanceof AuthenticationException) {
            throw ex;
        }
        if (ex instanceof ErrorResponse erro) {
            return ResponseEntity.status(erro.getStatusCode()).headers(erro.getHeaders()).body(erro.getBody());
        }
        log.error("Erro inesperado na API", ex);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR, "Algo deu errado do nosso lado. Tente de novo em instantes.");
        problem.setTitle("Erro no servidor");
        return ResponseEntity.internalServerError().body(problem);
    }
}
