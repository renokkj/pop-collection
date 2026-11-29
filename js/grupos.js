// Janela de grupos: lista, página do grupo, criar, editar e excluir.
import { $, el, toast } from "./base.js";
import { addGroupLocal, buys, cents, feeParts, fees, groupDue, groupTotal, grp, kindLabel, members, money, setGroups, stage, sumPrices } from "./contas.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { loadAll } from "./dados.js";
import { HINT, feeInputs, formLabels, openNewBuy, radio, setRadio, updateKindFields } from "./cadastro.js";
import { patch, patchGroup, patchMany } from "./acoes.js";
import { check, groupMoney, plural, rowArr, rowCol, rowPay, stack, thumb } from "./telas.js";
import { render } from "./render.js";

// ---------- janela de pedidos (lista + criar/editar) ----------
export const gdlg = $("groupDialog");
const gFees = feeInputs(updateGroupTotal);
$("gFeeFields").append(...gFees.nodes);
let gEditing = null, gFromList = false, gMembers = new Set(), gSaving = false, gOwnAdded = false;

export function openGroups() { showGroupList(); if (!gdlg.open) gdlg.showModal(); }
export function closeGroups() { if (!gSaving && gdlg.open) gdlg.close(); }
export function showGroupList() {
  gEditing = null; estado.gDetailId = null; estado.gReturnTo = null;
  $("gListView").hidden = false; $("gForm").hidden = true; $("gDetailView").hidden = true; $("gBack").hidden = true;
  $("gTitle").textContent = "Grupos";
  renderGroupList();
}
export function renderGroupList() {
  const box = $("gItems");
  if (!estado.groups.length) {
    box.replaceChildren(el("div", { class: "empty" }, el("strong", { text: "Nenhum grupo ainda" }),
      el("span", { text: "Um grupo junta os cards comprados juntos: os fretes e a taxa contam uma vez só. Registre dois ou mais cards de uma vez e o grupo é criado sozinho." })));
    return;
  }
  box.replaceChildren(...estado.groups.map((g) => {
    const m = members(g);
    const d = groupDue(g);
    // tocar no pedido abre a página dele: cards, pagamentos e todas as ações
    return el("button", { class: "gitem gitem-open", type: "button", "aria-label": "Abrir o grupo " + g.name, onclick: () => openGroupDetail(g, true) }, stack(m),
      el("div", { class: "info" },
        el("span", { class: "title", text: g.name }),
        el("span", { class: "tag", text: kindLabel(g) }),
        el("span", { class: "from" }, document.createTextNode(plural(m.length, "card", "cards") + " · "), el("b", { class: "num", text: money(groupTotal(g)) }),
          document.createTextNode(d > 0 ? " · falta " + money(d) : " · pago"))),
      el("span", { class: "chev", "aria-hidden": "true", text: "›" }));
  }));
}
// janela do pedido: abre ao clicar no pedido nas abas ou em "Ver" no botão Pedidos.
// Mostra os valores do pedido, os fretes e a taxa para marcar como pagos e cada card
// com as mesmas ações da aba em que ele está (pagar, chegou, editar, excluir).
export function openGroupDetail(g, fromList) {
  showGroupDetail(g, fromList);
  if (!gdlg.open) gdlg.showModal();
  $("gDetailView").scrollTop = 0;
}
export function showGroupDetail(g, fromList) {
  estado.gDetailId = g.id; gEditing = null;
  if (fromList !== undefined) $("gBack").hidden = !fromList;
  const m = members(g);
  const d = groupDue(g);
  const status = el("div", { class: "status" },
    el("div", { class: "checks" }, ...feeParts(g).map((x) => check(x.check, g[x.paid], (v) => patchGroup(g, { [x.paid]: v })))),
    d > 0 ? el("span", { class: "pill warn" }, document.createTextNode("Falta pagar no grupo "), el("b", { class: "num", text: money(d) }))
      : el("span", { class: "pill ok", text: "Grupo pago" }));
  const head = el("div", { class: "gdetail-head" }, stack(m),
    el("div", { class: "info" }, el("span", { class: "tag tag-group", text: "Grupo · " + kindLabel(g) }), groupMoney(g, m)),
    status);
  const loose = buys().filter((c) => !c.group_id).length;
  const acts = el("div", { class: "gactions" },
    el("button", { class: "btn-primary", type: "button", text: "+ Registrar card neste grupo", onclick: () => { closeGroups(); openNewBuyIn(g); } }),
    loose ? el("button", { class: "btn-ghost", type: "button", text: "Adicionar card já cadastrado", onclick: () => showAddExisting(g) }) : null,
    el("button", { class: "btn-ghost", type: "button", text: "Editar grupo", onclick: () => { estado.gReturnTo = g; openGroupForm(g, true); } }));
  const sections = [["pay", "Em Pagamento", rowPay], ["arr", "Em Chegada", rowArr], ["col", "Chegaram", rowCol]].map(([st, name, fn]) => {
    const list = m.filter((c) => stage(c) === st);
    if (!list.length) return null;
    const all = st === "arr" && list.length > 1 ? el("button", { class: "btn-ok", type: "button", text: `Todos os ${list.length} chegaram ✓`,
      onclick: () => patchMany(list, { arrived: true, arrived_at: new Date().toISOString() }, `${list.length} cards chegaram! Já estão no Binder.`) }) : null;
    return el("section", { class: "gsection" },
      el("div", { class: "gsection-head" }, el("h3", {}, document.createTextNode(name + " "), el("span", { class: "count", text: list.length })), all),
      el("div", { class: "table" }, ...list.map((c) => el("div", { class: "gcard" }, fn(c, true),
        el("button", { class: "linkbtn gout", type: "button", text: "Tirar do grupo", "aria-label": "Tirar do grupo: " + c.name,
          onclick: () => patch(c, { group_id: null }, `${c.name} saiu do grupo ${g.name}.`) })))));
  }).filter(Boolean);
  $("gDetailView").replaceChildren(head, acts,
    ...(sections.length ? sections : [el("div", { class: "empty" }, el("span", { text: "Nenhum card neste grupo ainda. Registre um card novo ou adicione um que já está cadastrado." }))]));
  $("gTitle").textContent = g.name;
  $("gListView").hidden = true; $("gForm").hidden = true; $("gDetailView").hidden = false;
}
function openGroupForm(g, fromList) {
  if (estado.saving) return;
  gEditing = g || null; gFromList = fromList; gOwnAdded = false; estado.gDetailId = null;
  gMembers = new Set(g ? members(g).map((c) => c.id) : []);
  $("gForm").reset();
  $("gName").value = g ? g.name : "";
  setRadio("gType", g ? g.purchase_type : "individual");
  setRadio("gOrigin", g ? g.origin : "nacional");
  gFees.fill(g || {});
  $("gTitle").textContent = g ? "Editar grupo" : "Novo grupo";
  $("gSubmit").textContent = g ? "Salvar grupo" : "Criar grupo";
  $("gDelete").hidden = !g;
  $("gDelConfirm").hidden = true;
  $("gListView").hidden = true; $("gDetailView").hidden = true; $("gForm").hidden = false; $("gBack").hidden = !fromList;
  $("gPickWrap").hidden = !!g; // num pedido que já existe, os cards são mexidos na página do pedido
  $("gSearch").hidden = buys().length < 8;
  updateGroupKind();
  renderPicker();
  if (!gdlg.open) gdlg.showModal();
  $("gName").focus();
}
function gKind() { return { t: radio("gType") || "individual", o: radio("gOrigin") || "nacional" }; }
function updateGroupKind() {
  const { t, o } = gKind();
  gFees.show(t, o);
  $("gHint").textContent = HINT[t + "-" + o].replace("em Editar", "em Editar, no botão Grupos");
  updateGroupTotal();
}
document.querySelectorAll("input[name=gType], input[name=gOrigin]").forEach((r) => r.addEventListener("change", updateGroupKind));

const STAGE_NAME = { pay: "Pagamento", arr: "Chegada", col: "Chegou" };
// um card fica em um pedido só: no criar/editar pedido, os de outro pedido aparecem bloqueados
const otherGroup = (c) => (grp(c) && (!gEditing || c.group_id !== gEditing.id) ? grp(c) : null);
function renderPicker() {
  const q = $("gSearch").value.trim().toLowerCase();
  const list = buys().filter((c) => !q || c.name.toLowerCase().includes(q))
    // os do pedido primeiro, depois os sem pedido; os que já estão em outro pedido vão por último
    .sort((a, b) => (gMembers.has(b.id) - gMembers.has(a.id)) || (!!otherGroup(a) - !!otherGroup(b)));
  const box = $("gPicker");
  if (!list.length) {
    box.replaceChildren(el("p", { class: "hint", text: estado.cards.length ? "Nenhum card com esse nome." : "Você ainda não tem compras. Registre pelo botão \"+ Registrar compra\"." }));
    return;
  }
  box.replaceChildren(...list.map((c) => {
    const other = otherGroup(c);
    const input = el("input", { type: "checkbox", disabled: other ? "" : null });
    input.checked = !other && gMembers.has(c.id);
    input.addEventListener("change", () => {
      input.checked ? gMembers.add(c.id) : gMembers.delete(c.id);
      item.classList.toggle("on", input.checked);
      updateGroupTotal();
    });
    const item = el("label", { class: "pick" + (input.checked ? " on" : "") + (other ? " locked" : ""), title: other ? `Este card já está no grupo "${other.name}". Para trocar, tire ele de lá primeiro.` : null }, input, thumb(c),
      el("span", { class: "pick-info" },
        el("span", { class: "title", text: c.name }),
        el("span", { class: "from", text: [c.gift ? "Presente" : money(c.price), STAGE_NAME[stage(c)]].join(" · ") }),
        other ? el("span", { class: "tag tag-group", text: `Já está no grupo "${other.name}"` }) : null));
    return item;
  }));
}
$("gSearch").addEventListener("input", renderPicker);

function updateGroupTotal() {
  const { t, o } = gKind();
  const sel = estado.cards.filter((c) => gMembers.has(c.id));
  $("gTotal").textContent = money(sumPrices(sel) + gFees.sum(t, o));
  $("gCount").textContent = sel.length;
  // cards sem pedido que tinham fretes próprios: avisa e oferece somar nos fretes do pedido
  const own = sel.filter((c) => !c.group_id && fees(c) > 0);
  const box = $("gOwnFees");
  box.hidden = !own.length;
  if (!own.length) return;
  const ownSum = cents(own.reduce((s, c) => s + fees(c), 0));
  if (gOwnAdded) { box.replaceChildren(el("span", { text: "Somamos os fretes desses cards nos fretes do grupo. Confira os valores acima." })); return; }
  box.replaceChildren(
    el("span", { text: `${own.length === 1 ? "1 card marcado tem" : own.length + " cards marcados têm"} fretes próprios (${money(ownSum)}). No grupo eles deixam de contar, mas ficam guardados caso o card saia do grupo.` }),
    el("button", { class: "btn-ghost", type: "button", text: "Somar nos fretes do grupo", onclick: () => {
      const add = (input, key) => { const v = cents(cents(input.value) + own.reduce((s, c) => s + (feeParts(c).some((x) => x.key === key) ? Number(c[key]) || 0 : 0), 0)); input.value = v || ""; };
      add(gFees.toGom, "shipping_to_gom"); add(gFees.tax, "import_tax"); add(gFees.ship, "shipping");
      gOwnAdded = true; updateGroupTotal();
    } }));
}

function setGroupBusy(on) {
  gSaving = on;
  ["gSubmit", "gCancel", "gDelete"].forEach((id) => ($(id).disabled = on));
}
$("gForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const name = $("gName").value.trim();
  if (!name) { $("gName").focus(); return; }
  const { t, o } = gKind();
  const values = { name, purchase_type: t, origin: o, ...gFees.values(t, o) };
  const wasNew = !gEditing;
  setGroupBusy(true);
  try {
    let g;
    if (gEditing) {
      g = Object.assign(gEditing, await api("/api/grupos/" + gEditing.id, { method: "PATCH", body: values }));
    } else {
      g = await api("/api/grupos", { method: "POST", body: values }); addGroupLocal(g);
    }
    const add = estado.cards.filter((c) => gMembers.has(c.id) && !c.group_id); // nunca tira um card de outro pedido
    const rem = estado.cards.filter((c) => c.group_id === g.id && !gMembers.has(c.id));
    if (add.length || rem.length) {
      const ids = estado.cards.filter((c) => (c.group_id === g.id && gMembers.has(c.id)) || add.includes(c)).map((c) => c.id);
      await api(`/api/grupos/${g.id}/cards`, { method: "PUT", body: { ids } });
      add.forEach((c) => (c.group_id = g.id));
      rem.forEach((c) => (c.group_id = null));
    }
    setGroupBusy(false);
    toast(wasNew ? `Grupo "${g.name}" criado com ${plural(gMembers.size, "card", "cards")}.` : "Grupo salvo.");
    if (estado.gReturnTo || wasNew) { estado.gReturnTo = null; showGroupDetail(g, true); } else gFromList ? showGroupList() : closeGroups();
    render();
  } catch (err) {
    setGroupBusy(false);
    toast("Não foi possível salvar o grupo. Tente de novo.");
    loadAll();
  }
});
$("gDelete").addEventListener("click", () => {
  const g = gEditing; if (!g) return;
  const n = members(g).length, f = fees(g);
  $("gDelConfirm").replaceChildren(
    el("span", { text: `Excluir o grupo "${g.name}"? ${n === 1 ? "O card continua cadastrado, só fica sem grupo." : n ? `Os ${n} cards continuam cadastrados, só ficam sem grupo.` : ""}${f > 0 ? ` Os fretes e a taxa do grupo (${money(f)}) deixam de ser somados.` : ""}` }),
    el("button", { class: "btn-danger", type: "button", style: "background:var(--danger);color:var(--surface)", text: "Sim, excluir grupo", onclick: () => deleteGroup(g) }),
    el("button", { class: "btn-ghost", type: "button", text: "Cancelar", onclick: () => ($("gDelConfirm").hidden = true) }));
  $("gDelConfirm").hidden = false;
});
async function deleteGroup(g) {
  setGroupBusy(true);
  try { await api("/api/grupos/" + g.id, { method: "DELETE" }); }
  catch (err) { toast("Não foi possível excluir o grupo."); return; }
  finally { setGroupBusy(false); }
  estado.cards.forEach((c) => { if (c.group_id === g.id) c.group_id = null; });
  setGroups(estado.groups.filter((x) => x.id !== g.id));
  toast("Grupo excluído. Os cards continuam cadastrados.");
  gFromList ? showGroupList() : closeGroups();
  render();
}
$("openGroups").addEventListener("click", openGroups);

// registrar um card novo direto num pedido (o pedido já vem escolhido)
function openNewBuyIn(g) {
  openNewBuy();
  $("fGroup").value = g.id; estado.groupTouched = true;
  updateKindFields(); formLabels();
}
// trazer para o pedido cards que já estão cadastrados e ainda não têm pedido
function showAddExisting(g) {
  estado.gReturnTo = g; estado.gDetailId = null;
  const pick = new Set();
  const q = el("input", { type: "search", placeholder: "Buscar card pelo nome", "aria-label": "Buscar card pelo nome" });
  const listBox = el("div", { class: "picker" });
  const btn = el("button", { class: "btn-primary", type: "button", text: "Adicionar ao grupo", disabled: "" });
  const note = el("p", { class: "hint" });
  const draw = () => {
    const term = q.value.trim().toLowerCase();
    const list = buys().filter((c) => !c.group_id && (!term || c.name.toLowerCase().includes(term)))
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
    listBox.replaceChildren(...(list.length ? list.map((c) => {
      const input = el("input", { type: "checkbox" });
      input.checked = pick.has(c.id);
      input.addEventListener("change", () => { input.checked ? pick.add(c.id) : pick.delete(c.id); item.classList.toggle("on", input.checked); sync(); });
      const item = el("label", { class: "pick" + (input.checked ? " on" : "") }, input, thumb(c),
        el("span", { class: "pick-info" }, el("span", { class: "title", text: c.name }),
          el("span", { class: "from", text: [c.seller, c.gift ? "Presente" : money(c.price), STAGE_NAME[stage(c)]].filter(Boolean).join(" · ") })));
      return item;
    }) : [el("p", { class: "hint", text: "Nenhum card sem grupo com esse nome." })]));
  };
  const sync = () => {
    btn.disabled = !pick.size;
    btn.textContent = pick.size > 1 ? `Adicionar ${pick.size} cards ao grupo` : "Adicionar ao grupo";
    const own = estado.cards.filter((c) => pick.has(c.id) && fees(c) > 0);
    note.textContent = own.length ? `Os fretes próprios ${own.length === 1 ? "desse card deixam" : "desses cards deixam"} de contar: no grupo valem os fretes do grupo. Se o card sair do grupo, eles voltam.` : "";
  };
  q.addEventListener("input", draw);
  btn.addEventListener("click", async () => {
    const list = estado.cards.filter((c) => pick.has(c.id) && !c.group_id);
    await patchMany(list, { group_id: g.id }, `${plural(list.length, "card adicionado", "cards adicionados")} ao grupo ${g.name}.`);
    estado.gReturnTo = null; showGroupDetail(g, true);
  });
  draw(); sync();
  $("gTitle").textContent = "Adicionar ao grupo";
  $("gBack").hidden = false;
  $("gDetailView").replaceChildren(...[
    el("p", { class: "hint", text: `Escolha os cards que fazem parte de "${g.name}". Só aparecem os que ainda não estão em nenhum grupo.` }),
    buys().filter((c) => !c.group_id).length > 8 ? q : null, listBox, note,
    el("div", { class: "form-btns" }, el("button", { class: "btn-ghost", type: "button", text: "Cancelar", onclick: () => $("gBack").click() }), btn)].filter(Boolean));
  $("gListView").hidden = true; $("gForm").hidden = true; $("gDetailView").hidden = false;
  $("gDetailView").scrollTop = 0;
}
$("gNew").addEventListener("click", () => openGroupForm(null, true));
$("gBack").addEventListener("click", () => { if (gSaving) return; if (estado.gReturnTo && estado.groupsById.has(estado.gReturnTo.id)) { const g = estado.gReturnTo; estado.gReturnTo = null; showGroupDetail(g, true); } else showGroupList(); });
$("gCancel").addEventListener("click", () => { if (gSaving) return; if (estado.gReturnTo) return $("gBack").click(); gFromList ? showGroupList() : closeGroups(); });
$("gClose").addEventListener("click", closeGroups);
gdlg.addEventListener("close", () => { estado.gDetailId = null; });
gdlg.addEventListener("cancel", (e) => { if (gSaving) e.preventDefault(); });
gdlg.addEventListener("click", (e) => { if (e.target === gdlg) closeGroups(); });
