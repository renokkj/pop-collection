// Tela do Financeiro: os números vêm prontos da API (GET /api/financeiro/resumo).
import { $, el } from "./base.js";
import { buys, money } from "./contas.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { box, go, plural } from "./telas.js";
import { render } from "./render.js";

// ---------- Financeiro ----------
// barras horizontais; fmt muda o número da direita (dinheiro por padrão)
function bars(rows, note, fmt = money, empty = "Nada para mostrar ainda.") {
  if (!rows.length) return el("p", { class: "box-empty", text: empty });
  const max = Math.max(...rows.map((r) => r[1])) || 1;
  return el("div", { class: "bars" }, ...rows.map(([label, v, sub]) => el("div", { class: "bar-row", title: `${label}: ${fmt(v)}${sub ? " · " + sub : ""}` },
    el("span", { class: "bar-label" }, document.createTextNode(label), sub ? el("small", { text: sub }) : null),
    el("span", { class: "bar-track", "aria-hidden": "true" }, el("span", { class: "bar-fill", style: `width:${Math.max(2, (v / max) * 100).toFixed(1)}%` })),
    el("span", { class: "bar-val num", text: fmt(v) }))),
    note ? el("p", { class: "hint", text: note }) : null);
}
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
// colunas dos últimos 12 meses (meses sem compra aparecem zerados); o valor aparece no maior e no mês atual,
// os outros ao passar o dedo ou o mouse
function monthColumns(months) {
  const now = new Date();
  const keys = [];
  for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`); }
  const vals = keys.map((k) => months.get(k) || 0);
  if (!vals.some((v) => v > 0)) return el("p", { class: "box-empty", text: "Nenhuma compra nos últimos 12 meses." });
  const max = Math.max(...vals);
  const iMax = vals.indexOf(max), iNow = keys.length - 1;
  const sel = el("p", { class: "cols-sel", "aria-live": "polite" });
  const show = (i) => { sel.textContent = `${MES[Number(keys[i].slice(5, 7)) - 1]} ${keys[i].slice(0, 4)}: ${money(vals[i])}`; };
  const cols = el("div", { class: "cols" }, ...keys.map((k, i) => {
    const mes = MES[Number(k.slice(5, 7)) - 1], ano = k.endsWith("-01") || i === 0 ? " " + k.slice(2, 4) : "";
    const curto = (i === iMax || i === iNow) && vals[i] > 0 ? moneyShort(vals[i]) : "";
    const lab = `${mes} ${k.slice(0, 4)}: ${money(vals[i])}`;
    // o nome da coluna começa pelo que aparece nela (R$ 30, dez 26), como pede a WCAG 2.5.3, e depois vem o valor completo
    return el("button", { class: "col" + (i === iNow ? " now" : ""), type: "button", title: lab, "aria-label": `${[curto, mes + ano].filter(Boolean).join(" ")} (${lab})`,
      onmouseenter: () => show(i), onfocus: () => show(i), onclick: () => show(i) },
      el("span", { class: "col-val num", text: curto }), " ", // o espaço não aparece (a coluna é flex), mas separa "R$ 30" de "dez" para leitores de tela
      el("span", { class: "col-bar", style: `height:${vals[i] > 0 ? Math.max(3, (vals[i] / max) * 100).toFixed(1) : 0}%` }),
      el("span", { class: "col-lab" }, mes, ano ? el("small", { class: "col-y", text: ano }) : null));
  }));
  show(iNow);
  return el("div", {}, cols, sel);
}
const moneyShort = (v) => (v >= 1000 ? "R$ " + (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : "R$ " + Math.round(v).toLocaleString("pt-BR"));
// de onde vem o dinheiro: uma barra dividida em photocards, fretes e taxas
function splitBar(parts) {
  const tot = parts.reduce((s, p) => s + p[1], 0);
  if (tot <= 0) return null;
  const pct = (v) => Math.round((v / tot) * 100) + "%";
  return el("section", { class: "box split" },
    el("div", { class: "box-head" }, el("h2", { text: "Para onde vai o dinheiro" })),
    el("div", { class: "split-bar", role: "img", "aria-label": parts.map(([l, v]) => `${l} ${pct(v)}`).join(", ") },
      ...parts.filter((p) => p[1] > 0).map(([l, v], i) => el("span", { class: "sp sp-" + parts.findIndex((x) => x[0] === l), style: `flex-grow:${v}`, title: `${l}: ${money(v)} (${pct(v)})` }))),
    el("div", { class: "split-legend" }, ...parts.map(([l, v], i) => el("span", { class: "leg" },
      el("i", { class: "sp-" + i, "aria-hidden": "true" }), el("b", { text: l }), el("span", { class: "num", text: `${money(v)} · ${pct(v)}` })))));
}
// O Financeiro vem pronto da API (CalculadoraFinanceira, no backend): o site não refaz essas contas.
// A chave muda quando uma compra ou um grupo muda; aí o site pede o resumo de novo.
let fin = { key: null, data: null, loadingKey: null, errorKey: null };
const finKey = () => JSON.stringify([buys(), estado.groups, estado.archived]);
function loadFin(key) {
  fin.loadingKey = key;
  api("/api/financeiro/resumo")
    .then((data) => { if (fin.loadingKey !== key) return; fin = { key, data, loadingKey: null, errorKey: null }; })
    .catch(() => { if (fin.loadingKey !== key) return; fin.loadingKey = null; fin.errorKey = key; })
    .finally(() => { if (estado.sec === "financeiro") render(); });
}

export function renderFin() {
  const out = $("fin");
  const key = estado.loading ? null : finKey();
  if (key && key !== fin.key && key !== fin.loadingKey && key !== fin.errorKey) loadFin(key);
  const d = fin.data;
  if (!d) {
    const failed = key && fin.errorKey === key;
    out.replaceChildren(el("div", { class: "empty" }, el("strong", { text: failed ? "Não consegui carregar o Financeiro agora" : "Carregando…" }),
      failed ? el("span", { text: "Confira a conexão. O servidor pode estar acordando." }) : null,
      failed ? el("button", { class: "btn-primary", type: "button", text: "Tentar de novo", onclick: () => { fin.errorKey = null; render(); } }) : null));
    return;
  }
  const num = (v) => Number(v) || 0;
  const kpi = (label, value, sub, cls) => el("div", { class: "kpi" + (cls ? " " + cls : "") },
    el("span", { class: "label", text: label }), el("span", { class: "value num", text: money(value) }), sub ? el("span", { class: "sub", text: sub }) : null);

  const catRows = d.porCategoria.map((c) => [c.nome, num(c.valor), plural(c.cards, "card", "cards")]);
  const months = new Map(d.porMes.map((m) => [m.mes, num(m.valor)]));
  const arq = d.arquivado || { total: 0, cards: 0 };

  // filter(Boolean): replaceChildren escreveria "null" na tela para as partes que não aparecem
  out.replaceChildren(...[
    el("div", { class: "kpis" },
      kpi("Total investido", d.totalInvestido, plural(d.cards, "card", "cards") + (arq.cards ? ` · inclui ${money(arq.total)} de coleções apagadas` : ""), "big"),
      kpi("Já pago", d.jaPago, plural(d.comprasQuitadas, "compra quitada", "compras quitadas"), "ok"),
      kpi("Falta pagar", d.faltaPagar, plural(d.comprasEmAberto, "compra em aberto", "compras em aberto"), num(d.faltaPagar) > 0 ? "warn" : ""),
      kpi("Em photocards", d.emPhotocards, "preço dos cards"),
      kpi("Em fretes", d.emFretes, "até a GOM e até você"),
      kpi("Em taxas", d.emTaxas, "taxa de importação")),
    splitBar([["Photocards", num(d.emPhotocards)], ["Fretes", num(d.emFretes)], ["Taxas", num(d.emTaxas)]]),
    box("Gasto nos últimos 12 meses", null, monthColumns(months),
      el("p", { class: "hint", text: "Pela data da compra. Fretes de grupo entram no mês em que o grupo foi criado." })),
    box("Por categoria", null, bars(catRows, d.presentes ? plural(d.presentes, "presente sem custo", "presentes sem custo") + " fora da conta." : null)),
    num(d.faltaPagar) > 0 ? el("div", { class: "fin-foot" },
      el("span", { text: `Falta pagar ${money(d.faltaPagar)}.` }),
      el("button", { class: "btn-primary", type: "button", text: "Ver pagamentos pendentes", onclick: () => go("compras", "pay") })) : null,
    fin.key !== key ? el("p", { class: "hint fin-api", text: "Atualizando…" }) : null].filter(Boolean));
}
