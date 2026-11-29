// Tela de Compras: filtros e as abas Pagamento, Chegada e Coleção.
import { $, el } from "./base.js";
import { fees, feesPaid, grp, members, money, stage, total } from "./contas.js";
import { estado, filt } from "./estado.js";
import { setColView } from "./acoes.js";
import { EMPTY, HEAD, HINT_TAB, groupHead, plural, rowArr, rowCol, rowPay } from "./telas.js";
import { render } from "./render.js";

// ---------- Compras ----------
const KIND_FILTERS = [["individual-nacional", "Individual Nacional"], ["individual-internacional", "Individual Internacional"], ["ceg-nacional", "CEG Nacional"], ["ceg-internacional", "CEG Internacional"], ["gift", "Presente"]];
// a categoria de um card num pedido é a do pedido (o card pode ter ficado com a categoria antiga)
const kindKey = (c) => { const src = grp(c) || c; return (src.purchase_type || "individual") + "-" + (src.origin || "nacional"); };
const filtering = () => !!(filt.q || filt.artist || filt.kind);
const matches = (c) => (!filt.q || c.name.toLowerCase().includes(filt.q))
  && (!filt.artist || (filt.artist === "-" ? !c.artist : (c.artist || "").toLowerCase() === filt.artist))
  && (!filt.kind || (filt.kind === "gift" ? c.gift : !c.gift && kindKey(c) === filt.kind));
export function fillSelect(sel, all, opts) {
  const cur = sel.value;
  sel.replaceChildren(el("option", { value: "", text: all }), ...opts.map(([v, t]) => el("option", { value: v, text: t })));
  sel.value = opts.some(([v]) => v === cur) ? cur : "";
}
export function distinct(list, key, none) {
  const m = new Map();
  let empty = false;
  list.forEach((c) => { const v = (c[key] || "").trim(); if (v) { if (!m.has(v.toLowerCase())) m.set(v.toLowerCase(), v); } else empty = true; });
  const opts = [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")).map(([k, v]) => [k, v]);
  if (empty && opts.length) opts.push(["-", none]);
  return opts;
}
function renderFilters(list) {
  fillSelect($("qArtist"), "Todos os artistas", distinct(list, "artist", "Sem grupo de K-pop"));
  fillSelect($("qKind"), "Todas as categorias", KIND_FILTERS);
  $("qArtist").hidden = $("qArtist").options.length < 2;
  filt.artist = $("qArtist").value;
  $("qClear").hidden = !filtering();
  $("filters").hidden = !list.length;
}
[["qArtist", "artist"], ["qKind", "kind"]].forEach(([id, k]) => $(id).addEventListener("change", () => { filt[k] = $(id).value; render(); }));
$("qName").addEventListener("input", () => { filt.q = $("qName").value.trim().toLowerCase(); render(); });
$("qClear").addEventListener("click", () => {
  Object.assign(filt, { q: "", artist: "", kind: "" });
  $("qName").value = ""; $("qArtist").value = ""; $("qKind").value = "";
  render();
});

export function renderCompras(sm) {
  renderFilters(sm.list);
  const on = filtering();
  const byStage = on ? { pay: sm.byStage.pay.filter(matches), arr: sm.byStage.arr.filter(matches), col: sm.byStage.col.filter(matches) } : sm.byStage;
  $("cPay").textContent = byStage.pay.length; $("cArr").textContent = byStage.arr.length; $("cCol").textContent = byStage.col.length;
  document.querySelectorAll("#mainTabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === estado.tab)));

  $("stepHint").textContent = HINT_TAB[estado.tab];
  const panel = $("panel"); panel.replaceChildren();
  const list = byStage[estado.tab];

  // monta a lista: cards soltos e blocos de pedido, na ordem do card mais recente
  const grouped = estado.tab !== "col" || estado.colView === "groups";
  const items = [], blocks = new Map();
  list.forEach((c) => {
    const g = grouped && grp(c);
    if (!g) { items.push({ card: c }); return; }
    let it = blocks.get(g.id);
    if (!it) { it = { g, cards: [] }; blocks.set(g.id, it); items.push(it); }
    it.cards.push(c);
  });
  // em Pagamento, pedidos com frete ou taxa em aberto aparecem mesmo sem cards aqui
  if (estado.tab === "pay" && !on) estado.groups.filter((g) => !blocks.has(g.id) && !feesPaid(g)).reverse().forEach((g) => items.unshift({ g, cards: [] }));

  if (estado.tab === "col") {
    // pedido com todos os cards concluídos: os fretes e a taxa entram no valor
    const full = estado.groups.filter((g) => { const m = members(g); return m.length && m.every((c) => stage(c) === "col"); });
    const colTotal = list.reduce((s, c) => s + total(c), 0) + (on ? 0 : full.reduce((s, g) => s + fees(g), 0));
    const viewSeg = estado.groups.length ? el("div", { class: "seg", role: "radiogroup", "aria-label": "Ver as compras concluídas" },
      ...[["cards", "Cards"], ["groups", "Por grupo"]].map(([v, label]) => {
        const r = el("input", { type: "radio", name: "colView", value: v });
        r.checked = estado.colView === v;
        r.addEventListener("change", () => setColView(v));
        return el("label", {}, r, el("span", { text: label }));
      })) : null;
    panel.append(el("div", { class: "panel-head" },
      el("p", {}, document.createTextNode(plural(list.length, "card", "cards") + " · "), el("span", { class: "num", text: money(colTotal) })),
      el("div", { class: "panel-tools" }, viewSeg)));
  }

  const table = el("div", { class: "table" });
  if (estado.loading) {
    table.append(el("div", { class: "empty" }, el("strong", { text: "Carregando suas compras…" })));
  } else if (!items.length && !on && !sm.list.length) {
    // primeira vez: explica o caminho de uma compra
    const step = (n, t, s) => el("li", {}, el("span", { class: "step-n", text: String(n) }), el("b", { text: t }), el("span", { text: s }));
    table.append(el("div", { class: "empty howto" },
      el("strong", { text: "Como funciona" }),
      el("ol", { class: "howto-steps" },
        step(1, "Registre a compra", "Foto, preço e fretes. Vários cards de uma vez viram um grupo."),
        step(2, "Marque o que pagou", "Preço, frete e taxa, um por um."),
        step(3, "Toque em \"Chegou\"", "O card vai para o seu Binder.")),
      el("button", { class: "btn-primary btn-add", type: "button", text: "+ Registrar a primeira compra", onclick: () => $("openAdd").click() })));
  } else if (!items.length) {
    const [t, s] = on ? ["Nenhuma compra com esses filtros", "Mude a busca ou use \"Limpar filtros\"."] : EMPTY[estado.tab];
    table.append(el("div", { class: "empty" }, el("strong", { text: t }), el("span", { text: s })));
  } else {
    table.append(el("div", { class: "thead" }, el("span", { text: "Foto" }), el("span", { text: "Card · Valores" }), el("span", { text: HEAD[estado.tab] }), el("span", {})));
    const fn = estado.tab === "pay" ? rowPay : estado.tab === "arr" ? rowArr : rowCol;
    items.forEach((it) => table.append(it.g
      ? el("div", { class: "group" }, groupHead(it.g, it.cards))
      : fn(it.card, false)));
  }
  panel.append(table);
}
