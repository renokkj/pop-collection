package com.popcollection.api.common;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.popcollection.api.foto.FotosIndisponiveis;

/**
 * Deixa todos os erros da API no mesmo formato (RFC 9457, "problem details"),
 * com mensagens em português que o site pode mostrar direto.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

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

    /** Última barreira: uma regra do banco recusou os dados (a API confere antes, então é raro). */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail handleBanco(DataIntegrityViolationException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT, "O banco não aceitou esses dados.");
        problem.setTitle("Dados recusados");
        return problem;
    }
}
