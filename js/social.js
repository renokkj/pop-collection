// Seguir, listas de seguidores, avisos e a pesquisa de colecionadores.
import { $, el, toast } from "./base.js";
import { signMore } from "./fotos.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { avatar, renderMe } from "./perfil.js";
import { plural } from "./telas.js";
import { render } from "./render.js";

// ---------- seguir ----------
const norm = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
async function loadMyFollowing() {
  estado.myFollowing = [];
  estado.myFollowing = (await api(`/api/perfis/${estado.user.id}/seguindo`).catch(() => null)) || [];
  await signMore(estado.myFollowing.map((x) => x.avatar_path), 60 * 60);
  if (estado.sec === "busca") renderBusca();
}
export const statBtn = (n, label, onclick) => el("button", { class: "pstat", type: "button", onclick },
  el("b", { class: "num", text: String(n) }), " " + label);
// botão Seguir / Seguindo / Seguir de volta; p precisa de id, username, i_follow (e follows_me, se souber)
export function followBtn(p, size, onChange) {
  const b = el("button", { type: "button" });
  const paint = () => {
    b.className = "pill" + (p.i_follow ? " pill-ghost" : "") + (size === "lg" ? "" : " pill-sm");
    b.textContent = p.i_follow ? "Seguindo" : p.follows_me ? "Seguir de volta" : "Seguir";
    b.setAttribute("aria-pressed", String(!!p.i_follow));
    b.setAttribute("aria-label", (p.i_follow ? "Deixar de seguir @" : "Seguir @") + p.username);
  };
  b.addEventListener("click", async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (b.disabled) return;
    const was = !!p.i_follow;
    b.disabled = true; p.i_follow = !was; paint();
    try { await api("/api/seguindo/" + p.id, { method: was ? "DELETE" : "PUT" }); }
    catch (err) { p.i_follow = was; paint(); toast("Não deu certo. Tente de novo."); return; }
    finally { b.disabled = false; }
    estado.followN.seguindo = Math.max(0, estado.followN.seguindo + (was ? -1 : 1));
    estado.myFollowing = null;
    [estado.visit && estado.visit.p, ...(sState.list || []), ...listRows, ...estado.notifRows].forEach((x) => { if (x && x !== p && x.id === p.id) x.i_follow = p.i_follow; });
    toast(was ? `Você deixou de seguir @${p.username}.` : `Seguindo @${p.username}.`);
    if (onChange) onChange(!was);
  });
  paint();
  return b;
}

// listas de seguidores e seguindo
const ldlg = $("listDialog");
let listRows = [];
export async function openFollowList(p, kind) {
  $("ldTitle").textContent = kind === "seguidores" ? "Seguidores" : "Seguindo";
  $("ldSub").textContent = "@" + p.username;
  $("ldBody").replaceChildren(el("div", { class: "people-msg", text: "Carregando…" }));
  listRows = [];
  if (!ldlg.open) ldlg.showModal();
  const data = await api(`/api/perfis/${p.id}/${kind}`).catch(() => null);
  if (!data) return $("ldBody").replaceChildren(el("div", { class: "people-msg", text: "Não consegui carregar a lista agora." }));
  listRows = data || [];
  await signMore(listRows.map((x) => x.avatar_path), 60 * 60);
  $("ldBody").replaceChildren(listRows.length
    ? el("div", { class: "people people-flat" }, ...listRows.map((x) => personRow(x)))
    : el("div", { class: "people-msg", text: kind === "seguidores" ? "Ninguém segue ainda." : "Ainda não segue ninguém." }));
}
$("ldClose").addEventListener("click", () => ldlg.close());
ldlg.addEventListener("click", (e) => { if (e.target === ldlg) ldlg.close(); });
ldlg.addEventListener("close", () => { if (estado.sec === "perfil" || estado.sec === "visita") render(); });

// ---------- avisos ----------
const ndlg = $("notifDialog");
export async function loadNotifs() {
  const me = estado.user;
  const data = await api("/api/avisos").catch(() => null);
  if (estado.user !== me || !data) return;
  // cada aviso já vem com quem seguiu ("de") e se você segue essa pessoa de volta
  estado.notifRows = (data || []).map((n) => ({ ...n.de, n, follows_me: true }));
  estado.unreadN = estado.notifRows.filter((x) => !x.n.read_at).length;
  await signMore(estado.notifRows.map((x) => x.avatar_path), 60 * 60);
  renderMe(); if (estado.sec === "perfil") render();
}
const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return "agora"; if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24); return d < 30 ? `há ${plural(d, "dia", "dias")}` : new Date(iso).toLocaleDateString("pt-BR");
};
export async function openNotifs() {
  const rows = estado.notifRows;
  $("ndBody").replaceChildren(rows.length
    ? el("div", { class: "people people-flat" }, ...rows.map((x) => {
        const r = personRow(x, `${ago(x.n.created_at)}`);
        r.querySelector(".person-txt b").textContent = `@${x.username} começou a seguir você`;
        r.classList.add("notif");
        if (!x.n.read_at) r.classList.add("unread");
        return r;
      }))
    : el("div", { class: "empty" }, el("strong", { text: "Nenhum aviso" }), el("span", { text: "Quando alguém seguir você, aparece aqui." })));
  if (!ndlg.open) ndlg.showModal();
  const unread = rows.filter((x) => !x.n.read_at);
  if (unread.length) {
    const now = new Date().toISOString();
    unread.forEach((x) => (x.n.read_at = now));
    estado.unreadN = 0; renderMe();
    await api("/api/avisos/lidos", { method: "POST" }).catch(() => {});
  }
}
$("ndClose").addEventListener("click", () => ndlg.close());
ndlg.addEventListener("click", (e) => { if (e.target === ndlg) ndlg.close(); });
ndlg.addEventListener("close", () => { if (estado.sec === "perfil") render(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && estado.user && estado.profile) loadNotifs(); });

// ---------- Colecionadores (pesquisa) ----------
// a API devolve a pesquisa de 20 em 20 (tem_mais diz se há outra página)
let sTimer = null, sSeq = 0, sState = { q: "", list: null, busy: false, error: false, page: 0, more: false, loadingMore: false };
async function searchPage(q, page) {
  const data = await api(`/api/perfis?busca=${encodeURIComponent(q)}&pagina=${page}`).catch(() => null);
  if (!data) return null;
  const itens = Array.isArray(data) ? data : data.itens || []; // Array: API antiga, sem páginas
  await signMore(itens.map((p) => p.avatar_path), 60 * 60);
  return { itens: itens.filter((p) => !estado.profile || p.id !== estado.profile.id), more: !Array.isArray(data) && !!data.tem_mais };
}
async function searchMore() {
  if (sState.loadingMore || !sState.more) return;
  const my = sSeq, st = sState;
  st.loadingMore = true; renderBusca();
  const r = await searchPage(st.q, st.page + 1);
  if (my !== sSeq || st !== sState) return;
  st.loadingMore = false;
  if (r) { const seen = new Set(st.list.map((p) => p.id)); st.list.push(...r.itens.filter((p) => !seen.has(p.id))); st.page += 1; st.more = r.more; }
  else toast("Não consegui carregar mais agora. Tente de novo.");
  renderBusca();
}
const personRow = (p, extra) => {
  const av = el("span", { class: "avatar" }); avatar(av, p);
  return el("div", { class: "person" },
    el("a", { class: "person-link", href: "#@" + p.username, onclick: () => { if (ldlg.open) ldlg.close(); if (ndlg.open) ndlg.close(); } },
      av, el("span", { class: "person-txt" }, el("b", { text: p.display_name }), el("span", { text: extra || "@" + p.username }))),
    p.is_me || (estado.profile && p.id === estado.profile.id) ? null : followBtn(p));
};
$("sQuery").addEventListener("input", () => {
  clearTimeout(sTimer);
  const q = $("sQuery").value.trim();
  const my = ++sSeq;
  sState = { q, list: null, busy: q.replace(/^@+/, "").length >= 2, error: false, page: 0, more: false, loadingMore: false };
  renderBusca();
  if (!sState.busy) return;
  sTimer = setTimeout(async () => {
    const r = await searchPage(q, 0);
    if (my !== sSeq) return;
    sState = { q, list: r ? r.itens : [], busy: false, error: !r, page: 0, more: !!(r && r.more), loadingMore: false };
    renderBusca();
  }, 250);
});
export function renderBusca() {
  const box = $("sResults");
  box.classList.remove("people");
  const { q, list, busy, error } = sState;
  if (!q || q.replace(/^@+/, "").length < 2) {
    const hint = el("div", { class: "empty" },
      el("strong", { text: "Encontre outros colecionadores" }),
      el("span", { text: "Busque por @username, nome ou grupo favorito (ex.: aespa). Você vê o Binder e a Wishlist de cada um, nunca valores ou compras." }));
    if (estado.myFollowing && estado.myFollowing.length) box.replaceChildren(el("h2", { class: "people-h", text: "Quem você segue" }), el("div", { class: "people" }, ...estado.myFollowing.map((x) => personRow(x))), hint);
    else box.replaceChildren(hint);
    if (!estado.myFollowing) loadMyFollowing();
  }
  else if (busy) box.replaceChildren(el("div", { class: "people-msg", text: "Buscando…" }));
  else if (error) box.replaceChildren(el("div", { class: "people-msg", text: "Não consegui buscar agora. Confira a conexão e tente de novo." }));
  else if (!list.length) box.replaceChildren(el("div", { class: "people-msg", text: `Ninguém encontrado para "${q}".` }), ...seguindo());
  else {
    const nq = norm(q.replace(/^@+/, ""));
    box.replaceChildren(el("div", { class: "people" }, ...list.map((p) => {
      const g = (p.favorite_groups || []).find((x) => norm(x).startsWith(nq));
      return personRow(p, g && !norm(p.username).includes(nq) && !norm(p.display_name).includes(nq) ? `@${p.username} · curte ${g}` : null);
    })), ...(sState.more ? [el("div", { class: "form-btns people-more" },
      el("button", { class: "btn-ghost", type: "button", id: "sMore", disabled: sState.loadingMore, onclick: searchMore,
        text: sState.loadingMore ? "Carregando…" : "Ver mais colecionadores" }))] : []), ...seguindo());
  }
}
// "Quem você segue" embaixo dos resultados da busca
function seguindo() {
  return estado.myFollowing && estado.myFollowing.length
    ? [el("h2", { class: "people-h", text: "Quem você segue" }), el("div", { class: "people" }, ...estado.myFollowing.map((x) => personRow(x)))] : [];
}
