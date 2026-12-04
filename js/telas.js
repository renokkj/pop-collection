// Navegação entre as seções, barra de seções e a tela de Início.
import { $, el } from "./base.js";
import { allPaid, cents, due, feeParts, feesDue, feesPaid, groupDue, groupTotal, grp, kindLabel, members, money, parts, stage, sumPrices, total } from "./contas.js";
import { SECS, estado } from "./estado.js";
import { openNewBuy, startEdit } from "./cadastro.js";
import { closeGroups, openGroupDetail } from "./grupos.js";
import { patch, patchGroup, patchMany, removeCard, setFab } from "./acoes.js";
import { binderCards, openBinderForm, scopeFolders, wishCards } from "./binder.js";
import { cleanUser, renderMe } from "./perfil.js";
import { openVisit } from "./visita.js";
import { render } from "./render.js";

export function thumb(c) {
  const box = el("div", { class: "thumb" });
  const src = c.image_path && estado.photoUrls.get(c.image_path);
  if (src) box.append(el("img", { src, alt: c.name, loading: "lazy" }));
  else box.append(el("span", { text: (c.name || "?").trim().charAt(0).toUpperCase() }));
  return box;
}
// pilha com até 3 fotos dos cards do grupo
export function stack(list) {
  const box = el("div", { class: "stack", "aria-hidden": "true" });
  const top = list.slice(0, 3);
  if (!top.length) box.append(el("span"));
  top.forEach((c) => {
    const src = c.image_path && estado.photoUrls.get(c.image_path);
    box.append(el("span", {}, src ? el("img", { src, alt: "", loading: "lazy" }) : null));
  });
  return box;
}
function moneyBlock(c) {
  if (c.gift) return null; // presente: a etiqueta "Presente" já diz que não tem custo
  const lines = parts(c).flatMap((x) => [el("span", { text: x.label }), el("span", { class: "num", text: money(c[x.key]) })]);
  if (grp(c)) return el("div", { class: "money" }, ...lines, el("span", { class: "note", text: "Fretes e taxa no grupo" }));
  return el("div", { class: "money" }, ...lines,
    el("span", { class: "tot", text: "Total" }), el("span", { class: "num tot", text: money(total(c)) }));
}
export function groupMoney(g, m) {
  const lines = [el("span", { text: `Photocards (${m.length})` }), el("span", { class: "num", text: money(sumPrices(m)) })];
  feeParts(g).forEach((x) => lines.push(el("span", { text: x.label }), el("span", { class: "num", text: money(g[x.key]) })));
  return el("div", { class: "money" }, ...lines,
    el("span", { class: "tot", text: "Total do grupo" }), el("span", { class: "num tot", text: money(groupTotal(g)) }));
}
export function check(label, on, fn) {
  const input = el("input", { type: "checkbox" }); input.checked = !!on;
  input.addEventListener("change", () => fn(input.checked));
  return el("label", { class: "chk" + (on ? " on" : "") }, input, document.createTextNode(label));
}
const editButton = (c) => el("button", { class: "icon-btn", type: "button", text: "Editar", "aria-label": "Editar " + c.name, onclick: () => { closeGroups(); startEdit(c); } });
function deleteControls(c) {
  if (estado.confirmDelete === c.id) {
    return el("div", { class: "actions" },
      el("button", { class: "btn-danger", type: "button", text: "Apagar", onclick: () => { estado.confirmDelete = null; removeCard(c); } }),
      el("button", { class: "icon-btn", type: "button", text: "Cancelar", onclick: () => { estado.confirmDelete = null; render(); } }));
  }
  return el("div", { class: "actions" },
    editButton(c),
    el("button", { class: "icon-btn", type: "button", text: "Excluir", "aria-label": "Excluir " + c.name, onclick: () => { estado.confirmDelete = c.id; render(); } }));
}
// dentro do bloco do grupo o card não repete a categoria; solto, mostra o grupo a que pertence
function infoBlock(c, inGroup) {
  const g = grp(c);
  return el("div", { class: "info" },
    c.artist ? el("span", { class: "artist", text: c.artist }) : null,
    el("span", { class: "title", text: c.name }),
    inGroup ? null : el("span", { class: "tag" + (g ? " tag-group" : ""), text: c.gift ? (g ? "Presente · Grupo: " + g.name : "Presente") : g ? "Grupo: " + g.name : kindLabel(c) }),
    c.seller ? el("span", { class: "from" }, document.createTextNode("Vendedor: "), el("b", { text: c.seller })) : null,
    moneyBlock(c));
}

// sugestões do campo "Onde comprou": lojas comuns + vendedores que a pessoa já usou
const COMMON_SELLERS = ["GOM", "Shopee", "Mercado Livre", "Instagram", "X (Twitter)", "Weverse Shop", "Ktown4u", "AliExpress", "Amazon", "Vinted"];
// grupos de K-pop: os que a pessoa já usou + alguns comuns; o mesmo nome com outra caixa vira o já usado
const COMMON_ARTISTS = ["aespa", "Red Velvet", "TWICE", "BLACKPINK", "IVE", "LE SSERAFIM", "NewJeans", "ITZY", "NMIXX", "(G)I-DLE", "STAYC", "BABYMONSTER", "ILLIT", "KISS OF LIFE", "BTS", "Stray Kids", "SEVENTEEN", "ENHYPEN", "TXT", "ATEEZ", "NCT 127", "NCT DREAM", "RIIZE", "ZEROBASEONE"];
function knownArtists() {
  const seen = new Map();
  estado.cards.forEach((c) => { if (c.artist) seen.set(c.artist.toLowerCase(), c.artist); });
  return seen;
}
export function artistName(v) {
  const t = (v || "").trim().replace(/\s+/g, " ");
  if (!t) return null;
  const k = t.toLowerCase();
  return knownArtists().get(k) || COMMON_ARTISTS.find((a) => a.toLowerCase() === k) || t;
}
export function updateArtistList() {
  const seen = knownArtists();
  COMMON_ARTISTS.forEach((a) => { if (!seen.has(a.toLowerCase())) seen.set(a.toLowerCase(), a); });
  $("artistList").replaceChildren(...[...seen.values()].map((v) => el("option", { value: v })));
}
export function updateSellerList() {
  const seen = new Map();
  estado.cards.forEach((c) => { if (c.seller) seen.set(c.seller.toLowerCase(), c.seller); });
  COMMON_SELLERS.forEach((s) => { if (!seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s); });
  $("sellerList").replaceChildren(...[...seen.values()].map((v) => el("option", { value: v })));
}

const rowClass = (inGroup) => "row" + (inGroup ? " sub" : "");
// quanto já foi pago: barra + "Pago X de Y · falta Z"
function payProgress(tot, d, what = "Falta pagar") {
  const paid = cents(tot - d), pct = tot > 0 ? Math.round((paid / tot) * 100) : 0;
  return el("div", { class: "payprog" },
    el("span", { class: "payprog-track", "aria-hidden": "true" }, el("span", { class: "payprog-fill", style: `width:${pct}%` })),
    el("span", { class: "payprog-txt" },
      el("span", {}, document.createTextNode("Pago "), el("b", { class: "num", text: money(paid) }), document.createTextNode(" de " + money(tot))),
      d > 0 ? el("span", { class: "payprog-due" }, document.createTextNode(what + " "), el("b", { class: "num", text: money(d) })) : el("span", { class: "payprog-ok", text: "Tudo pago ✓" })));
}
const checksLabel = () => el("span", { class: "checks-label", text: "Marque o que você já pagou:" });
export function rowPay(c, inGroup) {
  const d = due(c);
  const status = el("div", { class: "status" },
    checksLabel(),
    el("div", { class: "checks" },
      ...parts(c).map((x) => check(x.check, c[x.paid], (v) => patch(c, { [x.paid]: v }, v && allPaid({ ...c, [x.paid]: v }) ? "Tudo pago! Foi para Chegada." : null)))),
    d > 0 || !grp(c)
      ? payProgress(total(c), d)
      : el("span", { class: "pill warn", text: "Aguardando os fretes do grupo" }));
  return el("div", { class: rowClass(inGroup) }, thumb(c), infoBlock(c, inGroup), status, deleteControls(c));
}
export function rowArr(c, inGroup) {
  // num grupo, "voltar" desmarca só o preço do card (os fretes do grupo valem para todos)
  const undo = grp(c) ? { paid_price: false } : { paid_price: false, paid_shipping: false, paid_shipping_to_gom: false, paid_tax: false };
  const status = el("div", { class: "status" },
    el("span", { class: "pill ok", text: c.gift ? "Presente · sem custo" : "Pago integralmente" }),
    el("div", { class: "checks" },
      el("button", { class: "btn-ok", type: "button", text: "Chegou ✓", onclick: () => patch(c, { arrived: true, arrived_at: new Date().toISOString() }, "Chegou! Já está no Binder.") }),
      c.gift ? null : el("button", { class: "icon-btn", type: "button", text: "Voltar p/ pagamento", onclick: () => patch(c, undo) })));
  return el("div", { class: rowClass(inGroup) }, thumb(c), infoBlock(c, inGroup), status, deleteControls(c));
}
export function rowCol(c, inGroup) {
  const when = c.arrived_at ? new Date(c.arrived_at).toLocaleDateString("pt-BR") : "";
  const status = el("div", { class: "status" },
    el("span", { class: "pill accent", text: when ? "Chegou em " + when : "Chegou" }),
    c.in_binder === false ? el("button", { class: "icon-btn", type: "button", style: "width:fit-content;padding-left:0", text: "Fora do Binder · pôr de volta", onclick: () => patch(c, { in_binder: true }, "Voltou para o Binder.") }) : null,
    el("button", { class: "icon-btn", type: "button", style: "width:fit-content;padding-left:0", text: "Ainda não chegou", onclick: () => patch(c, { arrived: false, arrived_at: null }) }));
  return el("div", { class: rowClass(inGroup) }, thumb(c), infoBlock(c, inGroup), status, el("div", { class: "actions" }, editButton(c)));
}

// cabeçalho do grupo em cada aba: nome, valores compartilhados e o andamento dos cards
export function groupHead(g, here) {
  const m = members(g);
  const info = el("div", { class: "info" },
    el("span", { class: "title", text: g.name }),
    el("span", { class: "tag tag-group", text: "Grupo · " + kindLabel(g) }),
    groupMoney(g, m));
  const status = el("div", { class: "status" });
  const note = (text) => status.append(el("span", { class: "from", text }));
  const countIn = (s) => m.filter((c) => stage(c) === s).length;
  if (estado.tab === "pay") {
    const d = groupDue(g);
    status.append(
      checksLabel(),
      el("div", { class: "checks" }, ...feeParts(g).map((x) => check(x.check, g[x.paid], (v) => patchGroup(g, { [x.paid]: v })))),
      payProgress(groupTotal(g), d, "Falta no grupo"));
    if (!m.length) note("Nenhum card neste grupo ainda. Toque no grupo para adicionar.");
    else if (here.length < m.length) note(`${m.length - here.length} de ${m.length} cards já saíram de Pagamento.`);
  } else if (estado.tab === "arr") {
    const arrived = countIn("col"), waiting = countIn("pay");
    // um presente chega a Chegada mesmo com os fretes do grupo em aberto
    status.append(feesPaid(g) ? el("span", { class: "pill ok", text: "Fretes e taxa pagos" })
      : el("span", { class: "pill warn" }, document.createTextNode("Falta pagar no grupo "), el("b", { class: "num", text: money(groupDue(g)) })));
    note(`${arrived} de ${plural(m.length, "card chegou", "cards chegaram")}` + (waiting ? ` · ${waiting} ainda em Pagamento` : ""));
    if (here.length > 1) status.append(el("button", { class: "btn-ok", type: "button", style: "width:fit-content", text: `Todos os ${here.length} chegaram ✓`,
      onclick: () => patchMany(here, { arrived: true, arrived_at: new Date().toISOString() }, `${here.length} cards chegaram! Já estão no Binder.`) }));
  } else {
    status.append(el("span", { class: "pill accent", text: `${here.length} de ${m.length} chegaram` }));
  }
  // clicar no grupo abre a janela do grupo com os cards dele
  const open = () => openGroupDetail(g, false);
  const head = el("div", { class: "row ghead clickable", role: "button", tabindex: "0", "aria-haspopup": "dialog", "aria-label": "Abrir o grupo " + g.name },
    stack(m), info, status, el("div", { class: "actions" }, el("span", { class: "gopen", "aria-hidden": "true" }, el("span", { class: "gopen-txt", text: "Ver grupo" }), " ›")));
  head.addEventListener("click", (e) => { if (!e.target.closest("button, label, input, a")) open(); });
  head.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === head) { e.preventDefault(); open(); } });
  return head;
}

export const HEAD = { pay: "Pagamento", arr: "Chegada", col: "Quando chegou" };
export const HINT_TAB = {
  pay: "Marque cada valor conforme for pagando. Quando estiver tudo pago, a compra passa sozinha para Chegada.",
  arr: "Tudo pago, agora é esperar. Quando o card chegar, toque em \"Chegou\" e ele vai para o seu Binder.",
  col: "Compras que já chegaram. Os cards também ficam no seu Binder.",
};
export const EMPTY = {
  pay: ["Nada pendente de pagamento", "Use \"+ Registrar compra\". A compra fica aqui até o preço, os fretes e as taxas estarem pagos."],
  arr: ["Nenhum card a caminho", "Quando tudo estiver pago, o card vem para cá esperando chegar."],
  col: ["Nenhuma compra concluída ainda", "As compras marcadas como \"Chegou\" ficam guardadas aqui."],
};
export function plural(n, s, p) { return `${n} ${n === 1 ? s : p}`; }
export const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
export const fmtDate = (iso) => (iso ? new Date(iso + "T12:00:00").toLocaleDateString("pt-BR") : "");
export const buyDate = (c) => c.purchased_on || (c.created_at || "").slice(0, 10);

// ---------- seções ----------
export function go(s, t) {
  if (t) { estado.tab = t; estado.confirmDelete = null; try { localStorage.setItem("pc-tab", t); } catch (e) {} }
  if (location.hash.slice(1) !== s) location.hash = s; // o hashchange desenha
  else { estado.sec = s; render(); }
}
// #@username abre o perfil de outra pessoa; #@username/binder e #@username/wishlist, a coleção inteira
export function applyHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("@")) {
    const [u, sc] = h.slice(1).split("/");
    openVisit(cleanUser(u), sc === "binder" || sc === "wishlist" ? sc : "");
    estado.sec = "visita";
    return true;
  }
  if (!SECS.includes(h)) return false;
  estado.sec = h;
  return true;
}
window.addEventListener("hashchange", () => {
  if (!applyHash()) return;
  setFab(false); render();
  window.scrollTo(0, 0);
});
export function renderNav(sm) {
  document.querySelectorAll(".navlinks a").forEach((a) => {
    if (a.dataset.sec === estado.sec) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  $("secInicio").hidden = estado.sec !== "inicio";
  $("secCompras").hidden = estado.sec !== "compras";
  $("secFinanceiro").hidden = estado.sec !== "financeiro";
  $("secBinder").hidden = estado.sec !== "binder" && estado.sec !== "wishlist";
  $("secPerfil").hidden = estado.sec !== "perfil";
  $("secBusca").hidden = estado.sec !== "busca";
  $("secVisita").hidden = estado.sec !== "visita";
  if (estado.sec === "busca") $("searchTop").setAttribute("aria-current", "page"); else $("searchTop").removeAttribute("aria-current");
  renderMe();
  const pend = sm.byStage.pay.length + sm.byStage.arr.length;
  $("nPend").hidden = !pend;
  $("nPend").textContent = pend;
  $("nPend").setAttribute("aria-label", plural(pend, "compra pendente", "compras pendentes"));
}

// linha compacta do Início: foto, nome, detalhe e uma ação
function mini(c, sub, action) {
  return el("div", { class: "mini" }, thumb(c),
    el("div", { class: "info" },
      el("span", { class: "title", text: c.name }),
      el("span", { class: "from", text: sub })),
    action || null);
}
export const box = (title, link, ...kids) => el("section", { class: "box" },
  el("div", { class: "box-head" }, el("h2", { text: title }), link || null), ...kids);
export const linkBtn = (text, s, t) => el("button", { class: "linkbtn", type: "button", text, onclick: () => go(s, t) });

// a partir de 1100 px o Início vira três colunas (js/visual.js redesenha ao cruzar essa largura)
export const inicioLargo = matchMedia("(min-width: 1100px)");

export function renderInicio(sm) {
  const home = $("home");
  // o resumo (Total, Já pago, Falta pagar): no computador largo cada número vai para a sua coluna;
  // no resto (e sem dados) volta inteiro para o lugar dele, acima de tudo
  const resumo = $("secInicio").querySelector(".summary");
  const [sTotal, sPago, sFalta] = [$("sTotal"), $("sPaid"), $("sDue")].map((x) => x.parentElement);
  resumo.append(sTotal, sPago, sFalta);
  resumo.hidden = false;
  if (estado.loading) { home.replaceChildren(el("div", { class: "empty" }, el("strong", { text: "Carregando…" }))); return; }
  if (!estado.cards.length && !estado.archived.count) {
    home.replaceChildren(el("div", { class: "box empty welcome" },
      el("div", { class: "cards-deco", "aria-hidden": "true" }, el("span"), el("span"), el("span")),
      el("strong", { text: "Comece pela sua primeira compra ou pelo Binder" }),
      el("span", { text: "Registre uma compra para acompanhar pagamento e chegada, ou adicione ao Binder os cards que você já tem." }),
      el("div", { class: "form-btns" },
        el("button", { class: "btn-primary", type: "button", text: "+ Registrar compra", onclick: () => openNewBuy() }),
        el("button", { class: "btn-ghost", type: "button", text: "Adicionar ao Binder", onclick: () => openBinderForm(null) }))));
    return;
  }
  const { pay, arr } = sm.byStage;
  const bc = binderCards();
  const wc = wishCards();
  const payDue = sm.dueSum;

  // 1) atalhos: aguardando pagamento, a caminho, Binder e Wishlist
  const tile = (cls, label, value, sub, onclick) => el("button", { class: "tile" + cls, type: "button", onclick },
    el("span", { class: "label", text: label }), el("span", { class: "value num", text: value }), el("span", { class: "sub", text: sub }));
  const tAguarda = tile(pay.length ? " warn" : "", "Aguardando pagamento", pay.length, payDue > 0 ? "faltam " + money(payDue) : "nada a pagar", () => go("compras", "pay"));
  const tCaminho = tile(arr.length ? " info-t" : "", "A caminho", arr.length, arr.length ? "pagos, esperando chegar" : "nenhum card a caminho", () => go("compras", "arr"));
  const tBinder = tile(" tile-binder", "No Binder", bc.length, plural(new Set(bc.filter((c) => c.artist).map((c) => c.artist.toLowerCase())).size, "grupo", "grupos") + " · " + plural(scopeFolders("binder").length, "pasta", "pastas"), () => go("binder"));
  const tWish = tile(" tile-wish", "Na Wishlist", wc.length, wc.length ? "último: " + wc[0].name : "nenhum card desejado", () => go("wishlist"));

  // 2) pagamentos pendentes: cards com valor em aberto e grupos com frete ou taxa em aberto
  const payItems = [
    ...estado.groups.filter((g) => feesDue(g) > 0).map((g) => ({ when: (g.created_at || "").slice(0, 10), node: el("div", { class: "mini" }, stack(members(g)),
      el("div", { class: "info" }, el("span", { class: "title", text: g.name }), el("span", { class: "from", text: "Fretes e taxa do grupo · falta " + money(feesDue(g)) })),
      el("button", { class: "btn-ghost btn-sm", type: "button", text: "Marcar pago", "aria-label": "Marcar pago: fretes e taxa de " + g.name, onclick: () => patchGroup(g, Object.fromEntries(feeParts(g).map((x) => [x.paid, true]))) })) })),
    ...pay.filter((c) => due(c) > 0).map((c) => ({ when: buyDate(c), node: mini(c, (c.artist ? c.artist + " · " : "") + "falta " + money(due(c)),
      el("button", { class: "btn-ghost btn-sm", type: "button", text: "Marcar pago", "aria-label": "Marcar pago: tudo de " + c.name,
        onclick: () => { const ch = Object.fromEntries(parts(c).map((x) => [x.paid, true])); patch(c, ch, allPaid({ ...c, ...ch }) ? "Tudo pago! Foi para Chegada." : "Pago. Faltam os fretes do grupo."); } })) })),
  ].sort((a, b) => a.when.localeCompare(b.when));

  // 3) próximas chegadas: as compras mais antigas primeiro
  const arrList = [...arr].sort((a, b) => buyDate(a).localeCompare(buyDate(b))).slice(0, 5);

  const payBox = box("Pagamentos pendentes", pay.length ? linkBtn("Ver todos", "compras", "pay") : null,
    payItems.length ? el("div", { class: "minis" }, ...payItems.slice(0, 5).map((x) => x.node))
      : el("p", { class: "box-empty", text: "Tudo pago por enquanto." }));
  const arrBox = box("Próximas chegadas", arr.length ? linkBtn("Ver todas", "compras", "arr") : null,
    arrList.length ? el("div", { class: "minis" }, ...arrList.map((c) => mini(c, "comprado em " + fmtDate(buyDate(c)),
      el("button", { class: "btn-ok btn-sm", type: "button", text: "Chegou ✓", "aria-label": "Chegou: " + c.name,
        onclick: () => patch(c, { arrived: true, arrived_at: new Date().toISOString() }, "Chegou! Já está no Binder.") }))))
      : el("p", { class: "box-empty", text: "Nenhum card a caminho." }));

  if (!inicioLargo.matches) {
    home.replaceChildren(el("div", { class: "tiles" }, tAguarda, tCaminho, tBinder, tWish), el("div", { class: "home-grid" }, payBox, arrBox));
    return;
  }
  // computador largo: três colunas independentes, cada uma cresce sozinha (sem buraco entre as caixas).
  // Mesmas posições de antes; só o "No Binder" sobe para logo abaixo de "Próximas chegadas".
  const num = (n) => el("div", { class: "summary" }, n);
  resumo.hidden = true;
  home.replaceChildren(
    el("div", { class: "home-col" }, payBox, num(sFalta)),
    el("div", { class: "home-col" }, arrBox, tBinder),
    el("div", { class: "home-col" }, num(sTotal), tCaminho, tAguarda, num(sPago), tWish));

}
