// Perfil de outra pessoa e a edição do seu perfil.
import { $, el, toast } from "./base.js";
import { dropPhotos, signMore, uploadPhoto } from "./fotos.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { pastedImage, radio, setRadio } from "./cadastro.js";
import { SCOPE_NAME, cdlg } from "./binder.js";
import { avatar, cleanUser, heroBg, profRow, saveError, userChecker, userProblem } from "./perfil.js";
import { followBtn, openFollowList, statBtn } from "./social.js";
import { artistName, linkBtn, plural } from "./telas.js";
import { render } from "./render.js";
import { deletingAccount, resetDataBox } from "./conta.js";

// ---------- perfil de outra pessoa ----------
// Tudo vem das funções do banco que só devolvem foto, nome, grupo e pasta.
export async function openVisit(username, scope) {
  if (estado.visit && estado.visit.username === username) { estado.visit.scope = scope; estado.visit.folder = "all"; return; }
  const v = estado.visit = { username, scope, loading: true, missing: false, p: null, cards: { binder: [], wishlist: [] }, folders: { binder: [], wishlist: [] }, folder: "all" };
  // uma chamada só: cabeçalho e, se estiverem visíveis, Binder e Wishlist
  const data = await api("/api/perfis/" + encodeURIComponent(username)).catch(() => null);
  if (estado.visit !== v) return;
  const p = data && data.perfil;
  if (!p) { v.loading = false; v.missing = true; return render(); }
  if (p.is_me) { estado.visit = null; location.replace("#" + (scope || "perfil")); return; }
  v.p = p;
  ["binder", "wishlist"].forEach((sc) => {
    v.cards[sc] = (data[sc] && data[sc].cards) || [];
    v.folders[sc] = (data[sc] && data[sc].pastas) || [];
  });
  await signMore([p.avatar_path, ...v.cards.binder.map((c) => c.image_path), ...v.cards.wishlist.map((c) => c.image_path),
    ...v.folders.binder.map((f) => f.cover_path), ...v.folders.wishlist.map((f) => f.cover_path)], 60 * 60);
  if (estado.visit !== v) return;
  v.loading = false;
  render();
  // coleções grandes vêm em partes: a primeira já está na tela, o resto chega em seguida
  for (const sc of ["binder", "wishlist"]) if (data[sc] && data[sc].tem_mais) await loadMoreCards(v, sc);
}
async function loadMoreCards(v, sc) {
  for (let page = 1; page < 500; page++) {
    const r = await api(`/api/perfis/${encodeURIComponent(v.username)}/cards?parte=${sc}&pagina=${page}`).catch(() => null);
    if (estado.visit !== v || !r) return;
    await signMore(r.itens.map((c) => c.image_path), 60 * 60);
    if (estado.visit !== v) return;
    v.cards[sc] = [...v.cards[sc], ...r.itens];
    render();
    if (!r.tem_mais) return;
  }
}
// card de outra pessoa: só a foto ampliada, o nome e o grupo
function openVisitCard(c) {
  estado.cdVisit = true; estado.cdId = null;
  const src = c.image_path && estado.photoUrls.get(c.image_path);
  $("cdTitle").textContent = c.name;
  $("cdBody").replaceChildren(
    el("div", { class: "cd-pic" }, src ? el("img", { src, alt: c.name }) : el("span", { text: (c.name || "?").charAt(0).toUpperCase() })),
    el("div", { class: "cd-info" },
      el("dl", { class: "cd-list" }, el("dt", { text: "Photocard" }), el("dd", { text: c.name }), el("dt", { text: "Grupo de K-pop" }), el("dd", { text: c.artist || "Sem grupo" }))));
  if (!cdlg.open) cdlg.showModal();
}
export function renderVisit() {
  const v = estado.visit;
  if (!v || v.loading && !v.p) {
    $("vProf").replaceChildren(el("div", { class: "empty" }, el("strong", { text: "Carregando perfil…" })));
    $("vRows").replaceChildren(); $("vScopeView").hidden = true; return;
  }
  if (v.missing) {
    $("vProf").replaceChildren(el("div", { class: "empty" }, el("strong", { text: `@${v.username} não foi encontrado` }),
      el("span", { text: "Confira o nome de usuário ou procure em Colecionadores." }),
      el("div", { class: "form-btns" }, linkBtn("Procurar colecionadores", "busca"))));
    $("vRows").replaceChildren(); $("vScopeView").hidden = true; return;
  }
  const p = v.p;
  const av = el("span", { class: "avatar xl" }); avatar(av, p);
  const stat = (n, label) => el("span", { class: "pstat" }, el("b", { class: "num", text: String(n) }), " " + label);
  $("vProf").replaceChildren(av,
    el("h1", { id: "vName", text: p.display_name }),
    el("span", { class: "prof-user", text: "@" + p.username }),
    el("div", { class: "prof-stats" },
      statBtn(p.followers, Number(p.followers) === 1 ? "seguidor" : "seguidores", () => openFollowList(p, "seguidores")),
      el("span", { class: "dot", "aria-hidden": "true", text: "·" }),
      statBtn(p.following, "seguindo", () => openFollowList(p, "seguindo"))),
    p.favorite_groups && p.favorite_groups.length ? el("div", { class: "chips" }, ...p.favorite_groups.map((g) => el("span", { class: "chip", text: g }))) : null,
    el("div", { class: "prof-btns" }, followBtn(p, "lg", (on) => { p.followers = Number(p.followers) + (on ? 1 : -1); render(); })));
  heroBg($("vProf"), p);
  const scope = v.scope;
  $("vRows").hidden = !!scope;
  $("vScopeView").hidden = !scope;
  if (!scope) {
    $("vRows").replaceChildren(...["binder", "wishlist"].map((sc) => profRow(sc, null, {
      owner: p.username, list: v.cards[sc], hidden: !p[sc + "_visible"], loading: v.loading,
      href: `#@${p.username}/${sc}`, onCard: openVisitCard })));
    return;
  }
  // coleção inteira, com as pastas
  const all = v.cards[scope], fs = v.folders[scope].map((f) => [f, all.filter((c) => c.folder_id === f.id)]).filter(([, l]) => l.length);
  if (v.folder !== "all" && !fs.some(([f]) => f.id === v.folder)) v.folder = "all";
  $("vScopeHead").replaceChildren(
    el("a", { class: "btn-ghost btn-sm", href: "#@" + p.username, text: "← Voltar ao perfil" }),
    el("h2", { text: `${SCOPE_NAME[scope]} de @${p.username}` }));
  const firstPic = (l) => { const c = l.find((x) => x.image_path && estado.photoUrls.get(x.image_path)); return c ? estado.photoUrls.get(c.image_path) : null; };
  const tile = (key, name, l, cover) => {
    const on = v.folder === key;
    return el("button", { class: "folder" + (on ? " on" : ""), type: "button", role: "listitem", "aria-pressed": String(on), onclick: () => { v.folder = key; render(); } },
      el("span", { class: "folder-cover" + (cover ? "" : " empty") }, cover ? el("img", { src: cover, alt: "", loading: "lazy" }) : null),
      el("span", { class: "folder-name", text: name }), el("span", { class: "folder-n", text: plural(l.length, "card", "cards") }));
  };
  $("vFolders").hidden = !fs.length;
  $("vFolders").replaceChildren(tile("all", "Todos", all, firstPic(all)),
    ...fs.map(([f, l]) => tile(f.id, f.name, l, (f.cover_path && estado.photoUrls.get(f.cover_path)) || firstPic(l))));
  const list = v.folder === "all" ? all : all.filter((c) => c.folder_id === v.folder);
  const grid = $("vGrid");
  if (!p[scope + "_visible"]) grid.replaceChildren(el("div", { class: "empty" }, el("strong", { text: `@${p.username} deixou ${scope === "wishlist" ? "a Wishlist" : "o Binder"} visível só para si.` })));
  else if (v.loading) grid.replaceChildren(el("div", { class: "empty" }, el("strong", { text: "Carregando…" })));
  else if (!list.length) grid.replaceChildren(el("div", { class: "empty" }, el("strong", { text: "Nenhum card aqui ainda" })));
  else grid.replaceChildren(...list.map((c) => {
    const src = c.image_path && estado.photoUrls.get(c.image_path);
    return el("button", { class: "pc", type: "button", "aria-label": c.name, title: c.name, onclick: () => openVisitCard(c) },
      src ? el("img", { src, alt: "", loading: "lazy" }) : el("span", { class: "pc-ph", text: (c.name || "?").charAt(0).toUpperCase() }));
  }));
}

// Editar perfil
const pedlg = $("profileDialog");
const peCheck = userChecker($("peUser"), $("peUserMsg"), "");
let peGroups = [], pePhoto = undefined, pePreview = null, peSaving = false; // pePhoto: undefined = sem mudança, null = tirar, Blob = nova
function peAvatar() {
  const node = $("peAv");
  if (pePhoto instanceof Blob) { node.replaceChildren(el("img", { src: pePreview, alt: "" })); node.classList.remove("no-pic"); }
  else avatar(node, pePhoto === null ? { display_name: $("peName").value || estado.profile.display_name } : { ...estado.profile, display_name: $("peName").value || estado.profile.display_name });
  $("peNoPhoto").hidden = pePhoto === null || (pePhoto === undefined && !estado.profile.avatar_path);
}
function peChips() {
  $("peGroups").replaceChildren(...peGroups.map((g) => el("span", { class: "chip" }, g,
    el("button", { type: "button", class: "chip-x", "aria-label": "Tirar " + g, text: "✕", onclick: () => { peGroups = peGroups.filter((x) => x !== g); peChips(); } }))));
  const full = peGroups.length >= 5;
  $("peGroupIn").disabled = full; $("peGroupAdd").disabled = full;
  $("peGroupIn").placeholder = full ? "Limite de 5 grupos" : "ex.: aespa";
}
function peAddGroup() {
  const g = artistName($("peGroupIn").value);
  if (!g) return $("peGroupIn").focus();
  if (!peGroups.some((x) => x.toLowerCase() === g.toLowerCase()) && peGroups.length < 5) peGroups.push(g);
  $("peGroupIn").value = ""; peChips(); $("peGroupIn").focus();
}
$("peGroupAdd").addEventListener("click", peAddGroup);
$("peGroupIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); peAddGroup(); } });
$("peName").addEventListener("input", () => { if (!(pePhoto instanceof Blob)) peAvatar(); });
$("peFile").addEventListener("change", async () => {
  const f = $("peFile").files && $("peFile").files[0];
  $("peFile").value = "";
  if (!f) return;
  try {
    pePhoto = await squareShrink(f);
    if (pePreview) URL.revokeObjectURL(pePreview);
    pePreview = URL.createObjectURL(pePhoto);
    peAvatar();
  } catch (err) { toast("Não deu para ler essa imagem. Tente um JPG ou PNG."); }
});
$("peNoPhoto").addEventListener("click", () => { pePhoto = null; peAvatar(); });
pedlg.addEventListener("paste", async (ev) => {
  const f = pastedImage(ev);
  if (!f || ev.target.closest("input[type=text], textarea")) return;
  ev.preventDefault();
  try { pePhoto = await squareShrink(f); if (pePreview) URL.revokeObjectURL(pePreview); pePreview = URL.createObjectURL(pePhoto); peAvatar(); } catch (err) {}
});
// foto de perfil: recorte quadrado no centro, 320 × 320
async function squareShrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const side = Math.min(img.width, img.height), out = Math.min(320, side);
    const cv = document.createElement("canvas"); cv.width = cv.height = out;
    cv.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
    return await new Promise((res) => cv.toBlob(res, "image/jpeg", 0.85));
  } finally { URL.revokeObjectURL(url); }
}
export function openProfileEdit() {
  if (!estado.profile) return;
  $("peName").value = estado.profile.display_name;
  $("peUser").value = estado.profile.username; peCheck.check();
  peGroups = [...(estado.profile.favorite_groups || [])]; peChips(); $("peGroupIn").value = "";
  setRadio("peBinder", estado.profile.binder_visibility); setRadio("peWish", estado.profile.wishlist_visibility);
  pePhoto = undefined; peAvatar();
  $("peErr").hidden = true; resetDataBox();
  $("peAccount").textContent = "Conta: " + (estado.user.email || "") + " (só você vê)";
  if (!pedlg.open) pedlg.showModal();
}
function closeProfileEdit() { if (!peSaving && !deletingAccount() && pedlg.open) pedlg.close(); }
$("peClose").addEventListener("click", closeProfileEdit);
$("peCancel").addEventListener("click", closeProfileEdit);
pedlg.addEventListener("cancel", (e) => { if (peSaving || deletingAccount()) e.preventDefault(); });
pedlg.addEventListener("click", (e) => { if (e.target === pedlg) closeProfileEdit(); });
const peError = (msg, focus) => { $("peErr").textContent = msg; $("peErr").hidden = !msg; if (focus) focus.focus(); };
$("peForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (peSaving) return;
  const name = $("peName").value.trim(), u = cleanUser($("peUser").value);
  if (!name) return peError("Escreva o nome de exibição.", $("peName"));
  const bad = u ? userProblem(u) : "Escolha um nome de usuário.";
  if (bad) return peError(bad, $("peUser"));
  if ($("peGroupIn").value.trim()) peAddGroup();
  peSaving = true; $("peSubmit").disabled = true; peError("");
  const old = estado.profile.avatar_path;
  let path = old, uploaded = null;
  try {
    if (pePhoto instanceof Blob) {
      uploaded = await uploadPhoto("perfil", pePhoto);
      path = uploaded;
    } else if (pePhoto === null) path = null;
    // a API apaga a foto antiga do Storage depois de salvar
    const data = await api("/api/perfil", { method: "PATCH", body: {
      display_name: name, username: u, favorite_groups: peGroups, avatar_path: path,
      binder_visibility: radio("peBinder") || "todos", wishlist_visibility: radio("peWish") || "todos",
    } });
    if (uploaded && pePreview) estado.photoUrls.set(uploaded, pePreview), (pePreview = null);
    estado.profile = data;
    peSaving = false; $("peSubmit").disabled = false;
    closeProfileEdit();
    toast("Perfil atualizado.");
    render();
  } catch (err) {
    if (uploaded) dropPhotos([uploaded]);
    peSaving = false; $("peSubmit").disabled = false;
    peError(saveError(err));
  }
});
