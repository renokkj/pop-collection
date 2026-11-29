// Testes das contas de dinheiro do site (js/contas.js), com os mesmos casos da API.
// Rodar na pasta do projeto: node --test "testes/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// o estado do app lê o endereço da página: aqui não tem navegador, então finge um vazio
globalThis.location = { hash: "" };
const { estado } = await import("../js/estado.js");
const { sums, setGroups } = await import("../js/contas.js");

const { casos } = JSON.parse(readFileSync(new URL("./casos-financeiro.json", import.meta.url), "utf8"));

for (const caso of casos) {
  test(caso.nome, () => {
    estado.cards = (caso.cards || []).map((c) => ({ kind: "compra", ...c }));
    setGroups(caso.grupos || []);
    estado.archived = { total: caso.arquivado?.total || 0, count: caso.arquivado?.cards || 0 };
    const sm = sums();
    assert.deepEqual({
      totalInvestido: sm.all, jaPago: sm.paid, faltaPagar: sm.dueSum,
      comprasEmAberto: sm.byStage.pay.length, comprasQuitadas: sm.byStage.arr.length + sm.byStage.col.length, cards: sm.n,
    }, caso.esperado);
  });
}
