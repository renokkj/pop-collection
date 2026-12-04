// Botão + do celular, menu "+ Novo", abas de Compras e as ações de marcar pago, chegou e apagar.
import { $, toast } from "./base.js";
import { members, stage } from "./contas.js";
import { api } from "./api.js";
import { busy, estado } from "./estado.js";
import { closeForm, openNewBuy, resetForm } from "./cadastro.js";
import { openGroups } from "./grupos.js";
import { openBinderForm } from "./binder.js";
import { render } from "./render.js";

// ---------- botão flutuante do celular ----------
// Em Compras, no Binder e na Wishlist o + abre direto o cadastro daquela seção; nas outras, as opções.
export function setFab(open) {
  $("fabMenu").hidden = !open; $("fabShade").hidden = !open;
  $("fabMain").setAttribute("aria-expanded", String(open));
  $("fabMain").setAttribute("aria-label", open ? "Fechar opções" : estado.sec === "compras" ? "Registrar compra" : estado.sec === "binder" ? "Adicionar ao Binder" : estado.sec === "wishlist" ? "Adicionar à Wishlist" : "Abrir opções de cadastro");
}
function addAction(kind) {
  setFab(false); setSideMenu(false);
  if (kind === "binder" || kind === "wishlist") openBinderForm(null, kind);
  else openNewBuy();
}
$("fabMain").addEventListener("click", () => {
  if (!$("fabMenu").hidden) return setFab(false);
  if (estado.sec === "compras") return addAction("buy");
  if (estado.sec === "binder" || estado.sec === "wishlist") return addAction(estado.sec);
  setFab(true);
});
document.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => addAction(b.dataset.add)));
// computador: o "+ Novo" da barra do topo abre as mesmas opções
function setSideMenu(open) { $("sideMenu").hidden = !open; $("sideAdd").setAttribute("aria-expanded", String(open)); }
$("sideAdd").addEventListener("click", () => setSideMenu($("sideMenu").hidden));
document.addEventListener("click", (e) => { if (!$("sideMenu").hidden && !e.target.closest(".side-new")) setSideMenu(false); });
$("fabShade").addEventListener("click", () => setFab(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!$("fabMenu").hidden) setFab(false); setSideMenu(false); } });
$("fabGroups").addEventListener("click", () => { setFab(false); openGroups(); });

// ---------- abas ----------
function setTab(t) {
  estado.tab = t; estado.confirmDelete = null;
  try { localStorage.setItem("pc-tab", t); } catch (e) {}
  render();
}
document.querySelectorAll("#mainTabs button").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
export function setColView(v) {
  estado.colView = v;
  try { localStorage.setItem("pc-colview", v); } catch (e) {}
  render();
}

// ---------- ações ----------
export async function patch(c, changes, msg) {
  if (busy.has(c.id)) return;
  busy.add(c.id);
  const before = { ...c };
  Object.assign(c, changes); render();
  try {
    await api("/api/cards/" + c.id, { method: "PATCH", body: changes });
    if (msg) toast(msg);
  } catch (err) { Object.assign(c, before); toast("Não foi possível atualizar. Tente de novo."); }
  busy.delete(c.id);
  render();
}
// muda vários cards de uma vez (ex.: "Todos chegaram")
export async function patchMany(list, changes, msg) {
  const ids = list.map((c) => c.id).filter((id) => !busy.has(id));
  if (!ids.length) return;
  const sel = list.filter((c) => ids.includes(c.id));
  ids.forEach((id) => busy.add(id));
  const before = sel.map((c) => ({ ...c }));
  sel.forEach((c) => Object.assign(c, changes)); render();
  try {
    await api("/api/cards", { method: "PATCH", body: { ids, alteracao: changes } });
    if (msg) toast(msg);
  } catch (err) { sel.forEach((c, i) => Object.assign(c, before[i])); toast("Não foi possível atualizar. Tente de novo."); }
  ids.forEach((id) => busy.delete(id));
  render();
}
// fretes e taxa do pedido: marcar como pago vale para todos os cards dele
export async function patchGroup(g, changes) {
  const key = "g:" + g.id;
  if (busy.has(key)) return;
  busy.add(key);
  const before = { ...g };
  const wasPay = members(g).filter((c) => stage(c) === "pay");
  Object.assign(g, changes); render();
  try {
    await api("/api/grupos/" + g.id, { method: "PATCH", body: changes });
    const moved = wasPay.filter((c) => stage(c) === "arr").length;
    if (moved) toast(`Tudo pago! ${moved === 1 ? "1 card foi" : moved + " cards foram"} para Chegada.`);
  } catch (err) { Object.assign(g, before); toast("Não foi possível atualizar. Tente de novo."); }
  busy.delete(key);
  render();
}
export async function removeCard(c) {
  try { await api("/api/cards/" + c.id, { method: "DELETE" }); }
  catch (err) { toast("Não foi possível apagar."); return; }
  estado.cards = estado.cards.filter((x) => x.id !== c.id);
  if (estado.editing && estado.editing.id === c.id) { resetForm(); closeForm(); }
  toast("Card apagado.");
  render();
}
