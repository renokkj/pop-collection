package com.popcollection.api.me;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/**
 * Monta uma planilha CSV no jeito do Excel em português: separador ";", vírgula nos centavos,
 * datas dd/mm/aaaa e a marca BOM no começo, para os acentos abrirem certos.
 */
final class PlanilhaCsv {

    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DecimalFormatSymbols BR = DecimalFormatSymbols.getInstance(Locale.of("pt", "BR"));

    private final StringBuilder texto = new StringBuilder("﻿");

    PlanilhaCsv linha(List<String> campos) {
        for (int i = 0; i < campos.size(); i++) {
            if (i > 0) {
                texto.append(';');
            }
            texto.append(campo(campos.get(i)));
        }
        texto.append("\r\n");
        return this;
    }

    @Override
    public String toString() {
        return texto.toString();
    }

    static String dinheiro(BigDecimal valor) {
        if (valor == null) {
            return "";
        }
        DecimalFormat f = new DecimalFormat("0.00", BR);
        return f.format(valor);
    }

    static String data(LocalDate data) {
        return data == null ? "" : DATA.format(data);
    }

    static String simNao(boolean valor) {
        return valor ? "Sim" : "Não";
    }

    /**
     * Aspas quando o texto tem ; " ou quebra de linha. Um texto que começa com = + - @ ganha um '
     * na frente, para o Excel não tratar um nome de card como fórmula (injeção de CSV).
     */
    static String campo(String valor) {
        if (valor == null || valor.isEmpty()) {
            return "";
        }
        String v = valor;
        if ("=+-@\t\r".indexOf(v.charAt(0)) >= 0) {
            v = "'" + v;
        }
        if (v.contains(";") || v.contains("\"") || v.contains("\n") || v.contains("\r")) {
            v = "\"" + v.replace("\"", "\"\"") + "\"";
        }
        return v;
    }
}
