// O seu perfil: criar o @username e a tela do perfil com Binder e Wishlist em carrossel.
import { $, el, show, toast } from "./base.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { authMsg } from "./login.js";
import { loadAll } from "./dados.js";
import { radio } from "./cadastro.js";
import { SCOPE_NAME, openCard, scopeCards } from "./binder.js";
import { loadNotifs, openFollowList, openNotifs, statBtn } from "./social.js";
import { openProfileEdit } from "./visita.js";
import { openSettings } from "./conta.js";
import { linkBtn, plural } from "./telas.js";
import { render } from "./render.js";

// ---------- perfil ----------
// Etapa 1: o seu perfil, com o Binder e a Wishlist em grade. Só mostra o que é da coleção:
// nome, grupo de K-pop e foto dos cards. Valores, grupos de compra, vendedor e datas ficam de fora.
const VIS_NAME = { todos: "Todos", so_eu: "Somente eu" };
const RESERVED = ["admin", "administrador", "suporte", "support", "popcollection", "pop.collection", "pop_collection", "perfil", "busca", "colecionadores", "null", "undefined"];
export const cleanUser = (v) => String(v || "").trim().replace(/^@+/, "").toLowerCase();
export function userProblem(u) {
  if (u.length < 3) return "Use pelo menos 3 caracteres.";
  if (!/^[a-z0-9._]+$/.test(u)) return "Use só letras sem acento, números, ponto e sublinhado.";
  if (/^\.|\.$|\.\./.test(u)) return "O ponto não pode ficar no começo, no fim ou repetido.";
  if (RESERVED.includes(u)) return "Esse nome é reservado. Escolha outro.";
  return "";
}
// procura se o @username já é de outra pessoa (a última digitação vence).
// buscar: como perguntar à API (no cadastro, antes de ter conta, é a rota pública)
// (function, e não const: visita.js cria o seu antes deste arquivo terminar de carregar)
function livreNaApi(u) { return api("/api/perfil/disponivel?username=" + encodeURIComponent(u)); }
export function userChecker(input, msg, okText, buscar = livreNaApi) {
  let seq = 0, timer = null;
  const state = { ok: false, value: "" };
  const set = (text, kind) => { msg.textContent = text; msg.className = "field-msg" + (kind ? " " + kind : ""); };
  const check = () => {
    clearTimeout(timer);
    const u = cleanUser(input.value);
    if (input.value !== u) { const pos = input.selectionStart; input.value = u; try { input.setSelectionRange(pos, pos); } catch (e) {} }
    state.ok = false; state.value = u;
    const bad = u ? userProblem(u) : "";
    if (!u) return set(okText, "");
    if (bad) return set(bad, "err");
    if (estado.profile && estado.profile.username === u) { state.ok = true; return set("Este é o seu nome de usuário.", ""); }
    set("Conferindo…", "");
    const my = ++seq;
    timer = setTimeout(async () => {
      const data = await buscar(u).catch(() => null);
      if (my !== seq) return;
      if (!data) return set("Não consegui conferir agora. Tente de novo.", "err");
      if (!data.disponivel) return set(`@${u} já está em uso.`, "err");
      state.ok = true; set(`@${u} está livre.`, "ok");
    }, 350);
  };
  input.addEventListener("input", check);
  state.check = check;
  return state;
}
export const saveError = (err) => (err && err.status === 409 ? "Esse @username acabou de ser escolhido por outra pessoa. Tente outro."
  : "Não consegui salvar: " + (err?.problem?.detail || err?.message || "erro desconhecido"));

export function avatar(node, p) {
  const src = p && p.avatar_path && estado.photoUrls.get(p.avatar_path);
  node.replaceChildren(src ? el("img", { src, alt: "" }) : el("span", { text: ((p && p.display_name) || "?").trim().charAt(0).toUpperCase() }));
  node.classList.toggle("no-pic", !src);
}
// fundo desfocado do topo do perfil: a própria foto da pessoa
export function heroBg(node, p) {
  const src = p && p.avatar_path && estado.photoUrls.get(p.avatar_path);
  node.style.setProperty("--hero", src ? `url("${src.replace(/"/g, "%22")}")` : "none");
}
export function renderMe() {
  avatar($("meSideAv"), estado.profile); avatar($("meTopAv"), estado.profile);
  $("meSide").classList.toggle("has-news", estado.unreadN > 0); $("meTop").classList.toggle("has-news", estado.unreadN > 0);
  $("meSideName").textContent = estado.profile ? estado.profile.display_name : "Meu perfil";
  $("meSideUser").textContent = estado.profile ? "@" + estado.profile.username : estado.user ? estado.user.email || "" : "";
  const on = estado.sec === "perfil";
  [$("meSide"), $("meTop")].forEach((a) => { if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
}

// primeira vez: criar o perfil
const psCheck = userChecker($("psUser"), $("psUserMsg"), "Letras minúsculas, números, ponto e sublinhado.");
export function openSetup() {
  show("profileSetupView");
  authMsg("", "err", "psMsg");
  // o @usuário escolhido no cadastro vem preenchido (e é conferido de novo: alguém pode ter pegado antes)
  const escolhido = cleanUser(estado.user.user_metadata && estado.user.user_metadata.username);
  if (!$("psUser").value && escolhido && !userProblem(escolhido)) { $("psUser").value = escolhido; psCheck.check(); }
  if (!$("psUser").value) {
    const base = cleanUser((estado.user.email || "").split("@")[0]).replace(/[^a-z0-9._]/g, "").replace(/^\.+|\.+$/g, "").replace(/\.\.+/g, ".").slice(0, 20);
    if (base.length >= 3 && !userProblem(base)) { $("psUser").value = base; psCheck.check(); }
  }
  $("psName").focus();
}
$("psForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("psName").value.trim(), u = cleanUser($("psUser").value);
  if (!name) { authMsg("Escreva o nome de exibição.", "err", "psMsg"); return $("psName").focus(); }
  const bad = u ? userProblem(u) : "Escolha um nome de usuário.";
  if (bad) { authMsg(bad, "err", "psMsg"); return $("psUser").focus(); }
  const btn = $("psSubmit"); btn.disabled = true; authMsg("", "err", "psMsg");
  try {
    estado.profile = await api("/api/perfil", { method: "POST", body: {
      username: u, display_name: name,
      binder_visibility: radio("psBinder") || "todos", wishlist_visibility: radio("psWish") || "todos",
    } });
  } catch (err) { return authMsg(saveError(err), "err", "psMsg"); }
  finally { btn.disabled = false; }
  estado.followN = { seguidores: 0, seguindo: 0 }; loadNotifs();
  toast("Perfil criado!");
  show("appView");
  estado.loading = true; render();
  loadAll();
});

// tela do perfil: foto no centro, nome, @username e Editar; embaixo, Binder e Wishlist em carrossel
// ícones dos botões redondos do perfil (traço, sem preenchimento)
const SINO = "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0";
// engrenagem simétrica de 8 dentes, centrada em (12, 12)
const ENGRENAGEM = "M19.17 10.16 L21.51 10.72 L21.51 13.28 L19.17 13.84 L18.37 15.77 L19.63 17.82 L17.82 19.63 L15.77 18.37 L13.84 19.17 L13.28 21.51 L10.72 21.51 L10.16 19.17 L8.23 18.37 L6.18 19.63 L4.37 17.82 L5.63 15.77 L4.83 13.84 L2.49 13.28 L2.49 10.72 L4.83 10.16 L5.63 8.23 L4.37 6.18 L6.18 4.37 L8.23 5.63 L10.16 4.83 L10.72 2.49 L13.28 2.49 L13.84 4.83 L15.77 5.63 L17.82 4.37 L19.63 6.18 L18.37 8.23Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z";
const icone = (d) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path"); path.setAttribute("d", d);
  svg.append(path); return svg;
};
const ROW_MAX = 20; // cards por carrossel; o resto fica em "Ver tudo"
// "Tentar de novo" do perfil que não carregou: pede o perfil outra vez, sem recarregar a página
async function tentarPerfilDeNovo() {
  const btn = $("pRetry"); if (btn) { btn.disabled = true; btn.textContent = "Carregando…"; }
  try {
    estado.profile = await api("/api/perfil");
    estado.followN = { seguidores: estado.profile.followers, seguindo: estado.profile.following };
    loadNotifs();
  } catch (err) {
    if (err.status === 404) return openSetup(); // a conta ainda não criou o perfil
    toast("Ainda não consegui. Tente de novo em instantes.");
  }
  render();
}
export function renderPerfil() {
  const p = estado.profile;
  if (!p) {
    $("prof").replaceChildren(el("div", { class: "empty" }, el("strong", { text: "Perfil indisponível" }),
      el("span", { text: "Não consegui carregar seu perfil agora. Confira a conexão e tente de novo." }),
      el("button", { class: "btn-ghost", type: "button", id: "pRetry", text: "Tentar de novo", onclick: tentarPerfilDeNovo })));
    $("pRows").replaceChildren();
    return;
  }
  const av = el("span", { class: "avatar xl" }); avatar(av, p);
  const stat = (n, label) => el("span", { class: "pstat" }, el("b", { class: "num", text: String(n) }), " " + label);
  $("prof").replaceChildren(
    av,
    el("h1", { id: "pName", text: p.display_name }),
    el("span", { class: "prof-user", text: "@" + p.username }),
    el("div", { class: "prof-stats" },
      statBtn(estado.followN.seguidores, estado.followN.seguidores === 1 ? "seguidor" : "seguidores", () => openFollowList(p, "seguidores")),
      el("span", { class: "dot", "aria-hidden": "true", text: "·" }),
      statBtn(estado.followN.seguindo, "seguindo", () => openFollowList(p, "seguindo"))),
    p.favorite_groups && p.favorite_groups.length ? el("div", { class: "chips" }, ...p.favorite_groups.map((g) => el("span", { class: "chip", text: g }))) : "", // replaceChildren escreveria null como texto
    el("div", { class: "prof-btns" },
      el("button", { class: "pill", type: "button", text: "Editar", onclick: openProfileEdit })),
    el("div", { class: "prof-icons" },
      el("button", { class: "round-btn pill-bell", type: "button", onclick: openNotifs, title: "Avisos", "aria-label": estado.unreadN ? plural(estado.unreadN, "aviso novo", "avisos novos") : "Avisos" },
        icone(SINO), estado.unreadN ? el("b", { class: "bell-n", text: String(estado.unreadN) }) : null),
      el("button", { class: "round-btn", type: "button", onclick: openSettings, title: "Configurações", "aria-label": "Configurações" }, icone(ENGRENAGEM))));
  heroBg($("prof"), p);
  $("pRows").replaceChildren(profRow("binder", p.binder_visibility), profRow("wishlist", p.wishlist_visibility));
}
// opts (perfil de outra pessoa): { list, href, onCard, hidden, owner, loading }
export function profRow(scope, vis, opts) {
  const o = opts || {};
  const wish = scope === "wishlist", all = o.list || scopeCards(scope), NAME = SCOPE_NAME[scope];
  const href = o.href || "#" + scope, onCard = o.onCard || openCard;
  const head = el("div", { class: "prow-head" },
    el("a", { class: "prow-title", href },
      el("h2", { text: NAME }), el("span", { class: "count", text: String(all.length) }),
      el("span", { class: "chev", "aria-hidden": "true" })),
    o.owner ? null : el("span", { class: "prow-vis" + (vis === "so_eu" ? " lock" : ""), text: vis === "so_eu" ? "Só você vê" : "Visível para todos" }));
  if (o.hidden) {
    head.querySelector(".count").remove(); head.querySelector(".chev").remove();
    const t = head.querySelector(".prow-title"); t.removeAttribute("href");
    return el("section", { class: "prow-sec", "aria-label": NAME }, head,
      el("div", { class: "prow-empty prow-lock" }, el("span", { text: `@${o.owner} deixou ${wish ? "a Wishlist" : "o Binder"} visível só para si.` })));
  }
  head.querySelector(".chev").innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
  let body;
  if (o.owner ? o.loading : estado.loading) body = el("div", { class: "prow-empty" }, "Carregando…");
  else if (!all.length && o.owner) body = el("div", { class: "prow-empty" }, el("span", { text: wish ? "A Wishlist está vazia." : "O Binder está vazio." }));
  else if (!all.length) body = el("div", { class: "prow-empty" },
    el("span", { text: wish ? "Sua Wishlist está vazia." : "Seu Binder está vazio." }),
    linkBtn(wish ? "Adicionar à Wishlist" : "Adicionar ao Binder", scope));
  else body = el("div", { class: "prow", role: "list" },
    ...all.slice(0, ROW_MAX).map((c) => {
      const src = c.image_path && estado.photoUrls.get(c.image_path);
      return el("button", { class: "prow-item", type: "button", role: "listitem", onclick: () => onCard(c) },
        el("span", { class: "pc" }, src ? el("img", { src, alt: "", loading: "lazy" }) : el("span", { class: "pc-ph", text: (c.name || "?").charAt(0).toUpperCase() })),
        el("span", { class: "prow-name", text: c.name }),
        el("span", { class: "prow-sub", text: c.artist || " " }));
    }),
    all.length > ROW_MAX ? el("a", { class: "prow-item prow-more", href, role: "listitem" },
      el("span", { class: "pc" }, el("span", { text: "Ver tudo" })), el("span", { class: "prow-name", text: plural(all.length, "card", "cards") })) : null);
  return el("section", { class: "prow-sec", "aria-label": NAME }, head, body);
}
