// Testes do modo demonstração (js/demo.js e js/demo-financeiro.js), sem navegador.
// Rodar na pasta do projeto: node --test "testes/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.location = { hash: "" };
const { resumoFinanceiro } = await import("../js/demo-financeiro.js");
const dados = JSON.parse(readFileSync(new URL("../demo/dados.json", import.meta.url), "utf8"));
const { casos } = JSON.parse(readFileSync(new URL("./casos-financeiro.json", import.meta.url), "utf8"));

// a conta da demonstração é a mesma da API: os mesmos casos do site e da CalculadoraFinanceira
for (const caso of casos) {
  test("demonstração: " + caso.nome, () => {
    const cards = (caso.cards || []).map((c) => ({ kind: "compra", ...c }));
    const r = resumoFinanceiro(cards, caso.grupos || [], caso.arquivado || {});
    assert.deepEqual({
      totalInvestido: r.totalInvestido, jaPago: r.jaPago, faltaPagar: r.faltaPagar,
      comprasEmAberto: r.comprasEmAberto, comprasQuitadas: r.comprasQuitadas, cards: r.cards,
    }, caso.esperado);
  });
}

test("demonstração: o Financeiro de exemplo é igual ao que a API respondeu", () => {
  const col = dados["/api/colecao"];
  assert.deepEqual(resumoFinanceiro(col.cards, col.grupos, col.arquivado), dados["/api/financeiro/resumo"]);
});

test("demonstração: toda foto de exemplo existe na pasta demo/fotos", () => {
  const texto = JSON.stringify(dados);
  const fotos = [...new Set(texto.match(/demo\/fotos\/[a-z0-9-]+\.svg/g))];
  assert.ok(fotos.length > 40);
  for (const f of fotos) readFileSync(new URL("../" + f, import.meta.url));
});
