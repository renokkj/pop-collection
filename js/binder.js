// Binder e Wishlist: grade, pastas, cadastro direto e a janela de detalhes do card.
import { $, el, toast } from "./base.js";
import { dropPhotos, shrink, uploadPhoto } from "./fotos.js";
import { grp, isBuy, kindLabel, money, parts, total } from "./contas.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { PASTE_KEY, openNewBuy, pastedImage, setPhoto, showPhoto, startEdit } from "./cadastro.js";
import { patch, patchMany, removeCard } from "./acoes.js";
import { artistName, buyDate, fmtDate, go, plural } from "./telas.js";
import { distinct, fillSelect } from "./compras.js";
import { render } from "./render.js";

// ---------- Binder ----------
// No Binder ficam os cards cadastrados direto nele e as compras que chegaram
// (a não ser que a pessoa tenha tirado a compra do Binder: in_binder = false).
const inBinder = (c) => c.kind === "binder" || (isBuy(c) && c.arrived && c.in_binder !== false);
const addedAt = (c) => c.arrived_at || c.created_at || "";
export const binderCards = () => estado.cards.filter(inBinder).sort((a, b) => addedAt(b).localeCompare(addedAt(a)));
const folderById = (id) => estado.folders.find((f) => f.id === id) || null;
export const scopeFolders = (scope) => estado.folders.filter((f) => f.scope === scope);
// Wishlist: os cards que a pessoa quer ter, mais recentes primeiro
const isWish = (c) => c.kind === "wishlist";
export const wishCards = () => estado.cards.filter(isWish).sort((a, b) => (b.wished_at || b.created_at || "").localeCompare(a.wished_at || a.created_at || ""));
// a mesma tela (grade, pastas, seleção) serve ao Binder e à Wishlist
const curScope = () => (estado.sec === "wishlist" ? "wishlist" : "binder");
export const scopeCards = (scope) => (scope === "wishlist" ? wishCards() : binderCards());
export const SCOPE_NAME = { binder: "Binder", wishlist: "Wishlist" };
const bFolderBy = { binder: "all", wishlist: "all" };
let bScope = "binder";
let bFolder = "all"; // "all", "none" ou o id da pasta aberta
const bFilt = { q: "", artist: "" };
let selecting = false;
let selDelConfirm = false; // a confirmação do "Excluir" da seleção está aberta
let todosEmGrade = false; // Wishlist em "Todos": fileiras por pasta, ou a grade toda depois de "Ver todos"
const selected = new Set();

async function createFolder(name, scope, cover_path = null) {
  const position = scopeFolders(scope).reduce((m, f) => Math.max(m, f.position || 0), 0) + 1;
  const data = await api("/api/pastas", { method: "POST", body: { name, scope, position, cover_path } });
  estado.folders.push(data);
  return data;
}

// campo "Pasta" com "+ Nova pasta" que cria a pasta sem sair do formulário
function folderPicker(wrap, scope, label) {
  // o escopo pode mudar depois (o mesmo cadastro serve ao Binder e à Wishlist)
  const sel = el("select", {});
  const name = el("input", { type: "text", placeholder: "Nome da nova pasta", maxlength: "60", "aria-label": "Nome da nova pasta", hidden: "" });
  wrap.replaceChildren(el("label", { class: "f" }, label, sel), name);
  wrap.classList.add("folderpick");
  const p = {
    refresh(keep) {
      const cur = keep !== undefined ? keep : sel.value;
      sel.replaceChildren(el("option", { value: "", text: "Sem pasta" }), el("option", { value: "new", text: "+ Nova pasta" }),
        ...scopeFolders(p.scope).map((f) => el("option", { value: f.id, text: f.name })));
      sel.value = cur === "new" || folderById(cur) ? cur : "";
      name.hidden = sel.value !== "new";
    },
    set(id) { name.value = ""; p.refresh(id || ""); },
    // devolve o id da pasta (criando a nova, se for o caso) ou null
    async value() {
      if (sel.value !== "new") return sel.value || null;
      const n = name.value.trim();
      if (!n) return null;
      const f = await createFolder(n, p.scope);
      p.refresh(f.id);
      return f.id;
    },
    needsName: () => sel.value === "new" && !name.value.trim(),
    name, scope,
  };
  sel.addEventListener("change", () => { name.hidden = sel.value !== "new"; if (!name.hidden) name.focus(); });
  p.refresh("");
  return p;
}
export const fFolder = folderPicker($("fFolderWrap"), "binder", "Pasta no Binder (opcional)");

// ---------- cadastro direto no Binder ----------
const bdlg = $("binderDialog");
const bdFolder = folderPicker($("bdFolderWrap"), "binder", "Pasta (opcional)");
let bdEntries = [], bdEditing = null, bdSaving = false, bdLast = null, bdScope = "binder";
function makeBEntry() {
  const e = { photoBlob: null, previewUrl: null, path: null };
  e.name = el("input", { type: "text", placeholder: "ex.: Karina · Armageddon POB", maxlength: "120" });
  e.artist = el("input", { type: "text", list: "artistList", placeholder: "ex.: aespa, TWICE", maxlength: "60" });
  e.file = el("input", { type: "file", accept: "image/*", "aria-label": "Foto do photocard" });
  e.dropText = el("span", {}, "+ foto", ...(PASTE_KEY ? [el("small", { class: "paste-tip", text: `ou ${PASTE_KEY}` })] : []));
  e.drop = el("label", { class: "drop", title: "Foto do photocard" }, e.dropText, e.file);
  e.file.addEventListener("change", () => { const f = e.file.files && e.file.files[0]; if (f) setPhoto(e, f); });
  e.num = el("span", { class: "entry-n" });
  e.removeBtn = el("button", { class: "icon-btn", type: "button", text: "Remover", onclick: () => {
    if (bdEntries.length < 2) return;
    if (e.previewUrl) URL.revokeObjectURL(e.previewUrl);
    e.node.remove(); bdEntries = bdEntries.filter((x) => x !== e); bdLabels();
  } });
  e.head = el("div", { class: "entry-head" }, e.num, e.removeBtn);
  e.node = el("div", { class: "entry" }, e.head, e.drop,
    el("div", { class: "fields fields-2" },
      el("label", { class: "f name" }, "Nome do photocard", e.name),
      el("label", { class: "f artist" }, "Grupo de K-pop", e.artist)));
  const mark = () => (bdLast = e);
  e.node.addEventListener("focusin", mark); e.node.addEventListener("pointerdown", mark);
  return e;
}
function bdAdd(focus) {
  const prev = bdEntries[bdEntries.length - 1];
  const e = makeBEntry();
  if (prev && prev.artist.value) e.artist.value = prev.artist.value;
  bdEntries.push(e); $("bdEntries").append(e.node);
  bdLabels();
  if (focus) e.name.focus();
}
function bdLabels() {
  const n = bdEntries.length;
  bdEntries.forEach((e, i) => { e.num.textContent = "Photocard " + (i + 1); e.head.hidden = n === 1; });
  $("bdMore").hidden = !!bdEditing;
  const to = bdScope === "wishlist" ? "à Wishlist" : "ao Binder";
  $("bdTitle").textContent = bdEditing ? "Editar photocard" : "Adicionar " + to;
  $("bdSubmit").textContent = bdEditing ? "Salvar alterações" : n > 1 ? `Adicionar ${n} photocards` : "Adicionar " + to;
  $("bdHint").textContent = bdScope === "wishlist" ? "Os cards que você quer ter. Quando conseguir um, abra o card e toque em \"Adquiri este photocard\"." : "Para os cards que você já tem. Não pede valores e não entra nos totais.";
  $("bdMsg").textContent = bdEditing ? "" : n > 1 ? `${n} cards` : "";
}
function bdReset() {
  bdEntries.forEach((e) => { if (e.previewUrl) URL.revokeObjectURL(e.previewUrl); });
  bdEntries = []; bdEditing = null; bdLast = null;
  $("bdEntries").replaceChildren(); $("bdErr").hidden = true;
  bdFolder.scope = bdScope;
  const here = estado.sec === bdScope && bFolder !== "all" && bFolder !== "none" ? bFolder : "";
  bdFolder.set(here);
  bdAdd(false);
}
export function openBinderForm(c, scope) {
  if (bdSaving) return;
  bdScope = c ? (isWish(c) ? "wishlist" : "binder") : scope || curScope();
  bdReset();
  if (c) {
    bdEditing = c;
    const e = bdEntries[0];
    e.name.value = c.name; e.artist.value = c.artist || "";
    const src = c.image_path && estado.photoUrls.get(c.image_path);
    if (src) showPhoto(e, src);
    bdFolder.set(c.folder_id);
  }
  bdLabels();
  if (!bdlg.open) bdlg.showModal();
  bdEntries[0].name.focus();
}
function closeBinderForm() { if (!bdSaving && bdlg.open) bdlg.close(); }
bdlg.addEventListener("close", () => { if (!bdSaving) bdReset(); });
bdlg.addEventListener("cancel", (e) => { if (bdSaving) e.preventDefault(); });
bdlg.addEventListener("click", (e) => { if (e.target === bdlg) closeBinderForm(); });
bdlg.addEventListener("paste", (ev) => {
  const file = pastedImage(ev);
  if (!file) return;
  ev.preventDefault();
  const target = (bdEntries.includes(bdLast) && bdLast) || bdEntries.find((x) => !x.photoBlob && !x.drop.querySelector("img")) || bdEntries[bdEntries.length - 1];
  setPhoto(target, file);
});
$("bdClose").addEventListener("click", closeBinderForm);
$("bdCancel").addEventListener("click", closeBinderForm);
$("bdMore").addEventListener("click", () => bdAdd(true));
$("bAdd").addEventListener("click", () => openBinderForm(null, curScope()));
function bdError(msg, focus) {
  $("bdErr").textContent = msg; $("bdErr").hidden = false;
  if (focus) focus.focus();
}
$("bdForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  $("bdErr").hidden = true;
  for (const e of bdEntries) {
    if (!e.photoBlob && !e.drop.querySelector("img")) return bdError("Falta a foto" + (bdEntries.length > 1 ? " de um dos cards." : "."), e.drop.querySelector("input"));
    if (!e.name.value.trim()) return bdError("Falta o nome do photocard.", e.name);
    if (!e.artist.value.trim()) return bdError("Falta o grupo de K-pop.", e.artist);
  }
  if (bdFolder.needsName()) return bdError("Dê um nome para a pasta nova.", bdFolder.name);
  bdSaving = true;
  $("bdSubmit").disabled = $("bdCancel").disabled = true;
  const uploaded = [];
  try {
    const folder_id = await bdFolder.value();
    for (const e of bdEntries) {
      e.path = null;
      if (!e.photoBlob) continue;
      e.path = await uploadPhoto("card", e.photoBlob); uploaded.push(e.path);
    }
    const keep = (e) => { if (e.path && e.previewUrl) { estado.photoUrls.set(e.path, e.previewUrl); e.previewUrl = null; } };
    if (bdEditing) {
      const e = bdEntries[0], c = bdEditing;
      const v = { name: e.name.value.trim(), artist: artistName(e.artist.value), folder_id };
      if (e.path) v.image_path = e.path;
      Object.assign(c, await api("/api/cards/" + c.id, { method: "PATCH", body: v })); keep(e);
      toast("Alterações salvas.");
    } else {
      const now = new Date().toISOString();
      const wish = bdScope === "wishlist";
      const rows = bdEntries.map((e) => ({ kind: bdScope, name: e.name.value.trim(), artist: artistName(e.artist.value), image_path: e.path, folder_id, purchased_on: null,
        ...(wish ? { arrived: false, arrived_at: null, wished_at: now } : { arrived: true, arrived_at: now }) }));
      const data = await api("/api/cards/lote", { method: "POST", body: rows });
      bdEntries.forEach(keep);
      estado.cards.unshift(...data);
      const f = folderById(folder_id);
      const to = wish ? "à Wishlist" : "ao Binder";
      toast((data.length > 1 ? `${data.length} cards adicionados ${to}` : "Card adicionado " + to) + (f ? ` · pasta ${f.name}.` : "."));
    }
    bdSaving = false; closeBinderForm();
    if (estado.sec !== bdScope) go(bdScope); else render();
  } catch (err) {
    dropPhotos(uploaded);
    bdError("Não foi possível salvar. Confira a conexão e tente de novo.");
  } finally {
    bdSaving = false;
    $("bdSubmit").disabled = $("bdCancel").disabled = false;
    if (bdlg.open) bdLabels();
    render();
  }
});

// ---------- pastas: criar, renomear, capa e excluir ----------
const fdlg = $("folderDialog");
let fdEditing = null, fdScope = "binder", fdCover = undefined, fdBlob = null, fdSaving = false, fdDepois = null;
// depois (opcional): o que fazer com a pasta nova assim que ela for criada (ex.: mover os cards selecionados)
function openFolder(f, scope, depois = null) {
  fdEditing = f; fdDepois = f ? null : depois; fdScope = f ? f.scope : scope || "binder"; fdCover = f ? f.cover_path : null; fdBlob = null;
  $("fdForm").reset();
  $("fdName").value = f ? f.name : "";
  $("fdTitle").textContent = f ? "Editar pasta" : "Nova pasta";
  $("fdSubmit").textContent = f ? "Salvar pasta" : "Criar pasta";
  $("fdDelete").hidden = !f; $("fdDelConfirm").hidden = true;
  renderCovers();
  if (!fdlg.open) fdlg.showModal();
  $("fdName").focus();
}
function folderCards(f) { return estado.cards.filter((c) => c.folder_id === f.id && (f.scope === "wishlist" ? isWish(c) : inBinder(c))); }
function renderCovers() {
  const f = fdEditing;
  const list = f ? folderCards(f).filter((c) => c.image_path && estado.photoUrls.get(c.image_path)).slice(0, 18) : [];
  $("fdCoverWrap").hidden = !f && !fdBlob;
  const opts = [];
  if (fdBlob) opts.push(["upload", URL.createObjectURL(fdBlob)]);
  else if (fdCover && !list.some((c) => c.image_path === fdCover) && estado.photoUrls.get(fdCover)) opts.push([fdCover, estado.photoUrls.get(fdCover)]);
  list.forEach((c) => opts.push([c.image_path, estado.photoUrls.get(c.image_path)]));
  const cur = fdBlob ? "upload" : fdCover;
  $("fdCovers").replaceChildren(...(opts.length ? opts.map(([key, src]) => el("button", { type: "button", class: "cover-opt" + (key === cur ? " on" : ""), "aria-pressed": String(key === cur),
    onclick: () => { if (key !== "upload") { fdBlob = null; fdCover = key; } renderCovers(); } }, el("img", { src, alt: "" })))
    : [el("p", { class: "hint", text: f ? "Sem fotos nesta pasta ainda. Envie uma imagem ou deixe a capa automática (a foto mais recente)." : "" })]));
}
$("fdFile").addEventListener("change", async () => {
  const file = $("fdFile").files && $("fdFile").files[0];
  if (!file) return;
  try { fdBlob = await shrink(file); renderCovers(); } catch (e) { toast("Não deu para ler essa imagem."); }
});
function closeFolder() { if (!fdSaving && fdlg.open) fdlg.close(); }
$("fdClose").addEventListener("click", closeFolder);
$("fdCancel").addEventListener("click", closeFolder);
fdlg.addEventListener("click", (e) => { if (e.target === fdlg) closeFolder(); });
fdlg.addEventListener("cancel", (e) => { if (fdSaving) e.preventDefault(); });
$("fdForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const name = $("fdName").value.trim();
  if (!name) return $("fdName").focus();
  fdSaving = true; $("fdSubmit").disabled = true;
  try {
    let cover = fdCover || null;
    if (fdBlob) {
      const path = await uploadPhoto("pasta", fdBlob);
      estado.photoUrls.set(path, URL.createObjectURL(fdBlob));
      cover = path;
    }
    if (fdEditing) {
      Object.assign(fdEditing, await api("/api/pastas/" + fdEditing.id, { method: "PATCH", body: { name, cover_path: cover } }));
      toast("Pasta salva.");
    } else {
      // a capa vai junto na criação: se a API recusar, nada fica pela metade
      const f = await createFolder(name, fdScope, cover || null);
      const depois = fdDepois;
      fdSaving = false; closeFolder();
      if (depois) return await depois(f);
      bFolder = f.id;
      toast(`Pasta "${name}" criada. Use Selecionar para colocar cards nela.`);
    }
    fdSaving = false; closeFolder();
  } catch (err) {
    toast("Não foi possível salvar a pasta. Tente de novo.");
  } finally { fdSaving = false; $("fdSubmit").disabled = false; render(); }
});
$("fdDelete").addEventListener("click", () => {
  const f = fdEditing; if (!f) return;
  const n = folderCards(f).length;
  $("fdDelConfirm").replaceChildren(
    el("span", { text: `Excluir a pasta "${f.name}"? ${n ? `${plural(n, "O card continua", `Os ${n} cards continuam`)} ${f.scope === "wishlist" ? "na Wishlist" : "no Binder"}, só ${n === 1 ? "fica" : "ficam"} sem pasta.` : "Ela está vazia."}` }),
    el("button", { class: "btn-danger strong", type: "button", text: "Sim, excluir pasta", onclick: () => deleteFolder(f) }),
    el("button", { class: "btn-ghost", type: "button", text: "Cancelar", onclick: () => ($("fdDelConfirm").hidden = true) }));
  $("fdDelConfirm").hidden = false;
});
async function deleteFolder(f) {
  fdSaving = true;
  try { await api("/api/pastas/" + f.id, { method: "DELETE" }); }
  catch (err) { toast("Não foi possível excluir a pasta."); return; }
  finally { fdSaving = false; }
  estado.cards.forEach((c) => { if (c.folder_id === f.id) c.folder_id = null; });
  estado.folders = estado.folders.filter((x) => x.id !== f.id);
  if (bFolder === f.id) bFolder = "all";
  closeFolder();
  toast(`Pasta excluída. Os cards continuam ${f.scope === "wishlist" ? "na Wishlist" : "no Binder"}.`);
  render();
}

// ---------- detalhes de um photocard ----------
export const cdlg = $("cardDialog");
let cdConfirm = false, cdAcquire = false;
export function openCard(c) { estado.cdId = c.id; cdConfirm = false; cdAcquire = false; refreshCard(); if (!cdlg.open) cdlg.showModal(); }
function closeCard() { if (cdlg.open) cdlg.close(); }
cdlg.addEventListener("close", () => { estado.cdId = null; estado.cdVisit = false; });
cdlg.addEventListener("click", (e) => { if (e.target === cdlg) closeCard(); });
$("cdClose").addEventListener("click", closeCard);
async function moveCards(list, folderId, msg) {
  await patchMany(list, { folder_id: folderId }, msg);
}
// da Wishlist direto para o Binder, sem valores (a pasta da Wishlist não vale lá)
function toBinder(c) {
  patch(c, { kind: "binder", arrived: true, arrived_at: new Date().toISOString(), folder_id: null }, "Foi para o Binder!");
}
export function refreshCard() {
  const c = estado.cards.find((x) => x.id === estado.cdId);
  if (!c) { closeCard(); return; }
  const src = c.image_path && estado.photoUrls.get(c.image_path);
  const pic = el("div", { class: "cd-pic" }, src ? el("img", { src, alt: c.name }) : el("span", { text: (c.name || "?").charAt(0).toUpperCase() }));
  const rows = [];
  const row = (label, value) => { if (value !== null && value !== undefined && value !== "") rows.push(el("dt", { text: label }), el("dd", {}, value)); };
  row("Grupo de K-pop", c.artist || null);
  const f = folderById(c.folder_id);
  if (isBuy(c)) {
    const g = grp(c);
    row("Vendedor", c.seller);
    row("Data da compra", fmtDate(buyDate(c)));
    row("Categoria", c.gift ? "Presente (sem custo)" : kindLabel(c));
    row("Grupo", g ? g.name : null);
    if (!c.gift) {
      row("Valores", el("div", { class: "money" },
        ...parts(c).flatMap((x) => [el("span", { text: x.label }), el("span", { class: "num", text: money(c[x.key]) })]),
        ...(g ? [el("span", { class: "note", text: "Fretes e taxa no grupo " + g.name })] : [el("span", { class: "tot", text: "Total" }), el("span", { class: "num tot", text: money(total(c)) })])));
      row("Pagamento", "Pago integralmente");
    }
    row("Chegada", c.arrived_at ? "Chegou em " + new Date(c.arrived_at).toLocaleDateString("pt-BR") : "Chegou");
  } else if (!isWish(c)) {
    row("No Binder desde", (c.arrived_at || c.created_at) ? new Date(c.arrived_at || c.created_at).toLocaleDateString("pt-BR") : null);
  }
  if (c.wished_at) row(isWish(c) ? "Na Wishlist desde" : "Esteve na Wishlist desde", new Date(c.wished_at).toLocaleDateString("pt-BR"));

  const move = el("select", { "aria-label": "Mover para a pasta" },
    el("option", { value: "", text: "Sem pasta" }), ...scopeFolders(isWish(c) ? "wishlist" : "binder").map((x) => el("option", { value: x.id, text: x.name })));
  move.value = c.folder_id || "";
  move.addEventListener("change", () => { const to = folderById(move.value); moveCards([c], move.value || null, to ? `Movido para a pasta ${to.name}.` : "Card sem pasta agora."); });

  let actions;
  if (cdAcquire) {
    // "Adquiri este photocard": vira compra (com valores) ou vai direto pro Binder
    actions = el("div", { class: "acquire" },
      el("strong", { text: "Como você conseguiu este card?" }),
      el("button", { class: "acq-opt", type: "button", onclick: () => { closeCard(); startEdit(c); } },
        el("b", { text: "Comprei: registrar como compra" }), el("span", { text: "Abre o cadastro de compra com a foto, o nome e o grupo já preenchidos. Ele entra em Pagamento." })),
      el("button", { class: "acq-opt", type: "button", onclick: () => { closeCard(); toBinder(c); } },
        el("b", { text: "Já está comigo: mover para o Binder" }), el("span", { text: "Sem valores, vai direto para o Binder." })),
      el("button", { class: "btn-ghost", type: "button", text: "Cancelar", onclick: () => { cdAcquire = false; refreshCard(); } }));
  } else if (cdConfirm) {
    actions = el("div", { class: "confirm cd-confirm" },
      el("span", { text: isBuy(c) ? "Este card veio de uma compra. Tirar só do Binder mantém a compra e os valores em Compras › Concluídas." : `Excluir "${c.name}" ${isWish(c) ? "da Wishlist" : "do Binder"}? A foto também é apagada.` }),
      isBuy(c) ? el("button", { class: "btn-ghost", type: "button", text: "Tirar só do Binder", onclick: () => { closeCard(); patch(c, { in_binder: false }, "Tirado do Binder. A compra continua em Concluídas."); } }) : null,
      el("button", { class: "btn-danger strong", type: "button", text: isBuy(c) ? "Excluir card e compra" : "Sim, excluir", onclick: () => { closeCard(); removeCard(c); } }),
      el("button", { class: "btn-ghost", type: "button", text: "Cancelar", onclick: () => { cdConfirm = false; refreshCard(); } }));
  } else {
    actions = el("div", { class: "cd-actions" },
      isWish(c) ? el("button", { class: "btn-primary cd-acq", type: "button", text: "Adquiri este photocard", onclick: () => { cdAcquire = true; refreshCard(); const q = $("cdBody").querySelector(".acquire"); if (q) q.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }) : null,
      el("button", { class: "btn-ghost", type: "button", text: "Editar", onclick: () => { closeCard(); isBuy(c) ? startEdit(c) : openBinderForm(c); } }),
      el("button", { class: "btn-danger", type: "button", text: "Excluir", onclick: () => { cdConfirm = true; refreshCard(); } }));
  }
  $("cdTitle").textContent = c.name;
  $("cdBody").replaceChildren(pic,
    el("div", { class: "cd-info" },
      el("span", { class: "tag" + (isWish(c) ? " tag-wish" : ""), text: isBuy(c) ? (c.gift ? "Presente" : "Compra") : isWish(c) ? "Na Wishlist" : "Cadastrado no Binder" }),
      el("label", { class: "f" }, "Pasta", move),
      rows.length ? el("dl", { class: "cd-list" }, ...rows) : null,
      actions));
}

// ---------- tela do Binder ----------
function folderTile(key, name, count, coverSrc, extra) {
  const on = bFolder === key;
  return el("button", { class: "folder" + (on ? " on" : ""), type: "button", role: "listitem", "aria-pressed": String(on), onclick: () => { bFolder = key; todosEmGrade = false; selected.clear(); render(); } },
    el("span", { class: "folder-cover" + (coverSrc ? "" : " empty") }, coverSrc ? el("img", { src: coverSrc, alt: "", loading: "lazy" }) : null),
    el("span", { class: "folder-name", text: name }),
    el("span", { class: "folder-n", text: plural(count, "card", "cards") }), extra || null);
}
const coverOf = (f, list) => {
  if (f.cover_path && estado.photoUrls.get(f.cover_path)) return estado.photoUrls.get(f.cover_path);
  const c = list.find((x) => x.image_path && estado.photoUrls.get(x.image_path));
  return c ? estado.photoUrls.get(c.image_path) : null;
};
[["bName", "q"]].forEach(([id, k]) => $(id).addEventListener("input", () => { bFilt[k] = $(id).value.trim().toLowerCase(); render(); }));
$("bArtist").addEventListener("change", () => { bFilt.artist = $("bArtist").value; render(); });
$("bSelect").addEventListener("click", () => { selecting = !selecting; selected.clear(); selDelConfirm = false; render(); });

const FILEIRA_MAX = 20;
function fileira(nome, cards, verTodos) {
  if (!cards.length) return "";
  return el("section", { class: "wrow", "aria-label": nome },
    el("div", { class: "wrow-head" },
      el("h2", {}, nome, el("span", { class: "wrow-n", text: plural(cards.length, "card", "cards") })),
      el("button", { class: "linkbtn", type: "button", text: "Ver todos", onclick: verTodos })),
    el("div", { class: "prow", role: "list" }, ...cards.slice(0, FILEIRA_MAX).map((c) => {
      const src = c.image_path && estado.photoUrls.get(c.image_path);
      return el("button", { class: "prow-item", type: "button", role: "listitem", title: c.name, onclick: () => openCard(c) },
        el("span", { class: "pc" }, src ? el("img", { src, alt: "", loading: "lazy" }) : el("span", { class: "pc-ph", text: (c.name || "?").charAt(0).toUpperCase() })),
        el("span", { class: "prow-name", text: c.name }),
        el("span", { class: "prow-sub", text: c.artist || " " }));
    })));
}
export function renderBinder() {
  const scope = curScope(), wish = scope === "wishlist", NAME = SCOPE_NAME[scope];
  // trocar entre Binder e Wishlist guarda a pasta aberta de cada um e zera busca e seleção
  if (scope !== bScope) {
    bFolderBy[bScope] = bFolder; bFolder = bFolderBy[scope]; bScope = scope;
    selecting = false; todosEmGrade = false; selected.clear(); selDelConfirm = false; bFilt.q = ""; bFilt.artist = ""; $("bName").value = ""; $("bArtist").value = "";
  }
  $("hBinder").textContent = NAME;
  $("bAdd").textContent = wish ? "+ Adicionar à Wishlist" : "+ Adicionar ao Binder";
  $("bName").setAttribute("aria-label", `Buscar na ${wish ? "Wishlist" : "coleção"} pelo nome`);
  $("secBinder").classList.toggle("is-wish", wish);
  const all = scopeCards(scope);
  const bf = scopeFolders(scope);
  if (bFolder !== "all" && bFolder !== "none" && !folderById(bFolder)) bFolder = "all";
  // pastas
  const none = all.filter((c) => !c.folder_id || !folderById(c.folder_id));
  const firstPic = (list) => { const c = list.find((x) => x.image_path && estado.photoUrls.get(x.image_path)); return c ? estado.photoUrls.get(c.image_path) : null; };
  $("bFolders").replaceChildren(
    folderTile("all", "Todos", all.length, firstPic(all)),
    ...bf.map((f) => { const l = all.filter((c) => c.folder_id === f.id); return folderTile(f.id, f.name, l.length, coverOf(f, l)); }),
    ...(bf.length && none.length ? [folderTile("none", "Sem pasta", none.length, firstPic(none))] : []),
    el("button", { class: "folder folder-new", type: "button", onclick: () => openFolder(null, scope) },
      el("span", { class: "folder-cover empty" }, el("span", { text: "+" })), el("span", { class: "folder-name", text: "Nova pasta" })));
  const open = folderById(bFolder);
  $("bFolderHead").hidden = !open;
  if (open) $("bFolderHead").replaceChildren(el("h2", { text: open.name }),
    el("button", { class: "btn-ghost btn-sm", type: "button", text: "Editar pasta", onclick: () => openFolder(open) }));

  // filtros
  fillSelect($("bArtist"), "Todos os artistas", distinct(all, "artist", "Sem grupo de K-pop"));
  $("bArtist").hidden = $("bArtist").options.length < 2;
  bFilt.artist = $("bArtist").value;
  $("bFilters").hidden = !all.length;
  $("bSelect").hidden = !all.length;
  $("bSelect").textContent = selecting ? "Cancelar seleção" : "Selecionar";

  // cards antigos sem grupo de K-pop
  const noArtist = all.filter((c) => !c.artist);
  $("bNoArtist").hidden = !noArtist.length || selecting;
  if (noArtist.length) $("bNoArtist").replaceChildren(
    el("span", { text: `${plural(noArtist.length, "card está", "cards estão")} sem grupo de K-pop.` }),
    el("button", { class: "btn-ghost btn-sm", type: "button", text: "Definir grupo", onclick: () => { selecting = true; selected.clear(); noArtist.forEach((c) => selected.add(c.id)); bFilt.artist = "-"; $("bArtist").value = "-"; render(); } }));

  let list = bFolder === "all" ? all : bFolder === "none" ? none : all.filter((c) => c.folder_id === bFolder);
  list = list.filter((c) => (!bFilt.q || c.name.toLowerCase().includes(bFilt.q))
    && (!bFilt.artist || (bFilt.artist === "-" ? !c.artist : (c.artist || "").toLowerCase() === bFilt.artist)));

  const grid = $("bGrid");
  if (estado.loading) grid.replaceChildren(el("div", { class: "empty" }, el("strong", { text: `Carregando ${wish ? "sua Wishlist" : "seu Binder"}…` })));
  else if (!all.length && wish) grid.replaceChildren(el("div", { class: "empty binder-empty" },
    el("div", { class: "cards-deco", "aria-hidden": "true" }, el("span"), el("span"), el("span")),
    el("strong", { text: "Sua Wishlist está vazia" }),
    el("span", { text: "Guarde aqui os cards que você quer ter. Quando conseguir um, ele vira compra ou vai direto para o Binder." }),
    el("div", { class: "form-btns" },
      el("button", { class: "btn-primary", type: "button", text: "+ Adicionar à Wishlist", onclick: () => openBinderForm(null, "wishlist") }))));
  else if (!all.length) grid.replaceChildren(el("div", { class: "empty binder-empty" },
    el("div", { class: "cards-deco", "aria-hidden": "true" }, el("span"), el("span"), el("span")),
    el("strong", { text: "Seu Binder está vazio" }),
    el("span", { text: "Adicione os cards que você já tem, ou registre uma compra: quando ela chegar, o card aparece aqui sozinho." }),
    el("div", { class: "form-btns" },
      el("button", { class: "btn-primary", type: "button", text: "+ Adicionar ao Binder", onclick: () => openBinderForm(null) }),
      el("button", { class: "btn-ghost", type: "button", text: "Registrar uma compra", onclick: () => openNewBuy() }))));
  else if (!list.length) grid.replaceChildren(el("div", { class: "empty" },
    el("strong", { text: open && !bFilt.q && !bFilt.artist ? "Pasta vazia" : "Nenhum card aqui" }),
    el("span", { text: open && !bFilt.q && !bFilt.artist ? "Toque em Selecionar, marque os cards e mova para esta pasta." : "Mude a busca ou o filtro." })));
  else if (wish && bFolder === "all" && bf.length && !todosEmGrade && !selecting && !bFilt.q && !bFilt.artist)
    // Wishlist com pastas: uma fileira para "Todos" e uma para cada pasta, cada uma com "Ver todos"
    grid.replaceChildren(
      fileira("Todos", all, () => { todosEmGrade = true; render(); }),
      ...bf.map((f) => fileira(f.name, all.filter((c) => c.folder_id === f.id), () => { bFolder = f.id; render(); })).filter(Boolean),
      none.length ? fileira("Sem pasta", none, () => { bFolder = "none"; render(); }) : "");
  else grid.replaceChildren(...list.map((c) => {
    const src = c.image_path && estado.photoUrls.get(c.image_path);
    const on = selected.has(c.id);
    return el("button", { class: "pc" + (on ? " on" : ""), type: "button", "aria-label": c.name, "aria-pressed": selecting ? String(on) : null, title: c.name,
      onclick: () => { if (!selecting) return openCard(c); on ? selected.delete(c.id) : selected.add(c.id); render(); } },
      src ? el("img", { src, alt: "", loading: "lazy" }) : el("span", { class: "pc-ph", text: (c.name || "?").charAt(0).toUpperCase() }),
      selecting ? el("span", { class: "pc-check", "aria-hidden": "true", text: on ? "✓" : "" }) : null);
  }));

  // barra de seleção: mover para pasta e definir grupo
  const bar = $("bSelBar");
  bar.hidden = !selecting;
  if (selecting) {
    const sel = all.filter((c) => selected.has(c.id));
    const to = el("select", { "aria-label": "Mover para a pasta" }, el("option", { value: "", text: "Mover para…" }),
      ...bf.map((f) => el("option", { value: f.id, text: f.name })), el("option", { value: "none", text: "Sem pasta" }), el("option", { value: "new", text: "+ Nova pasta" }));
    to.disabled = !sel.length;
    to.addEventListener("change", async () => {
      const id = to.value;
      if (id === "new") {
        // a janela de pasta do site; os cards vão para a pasta assim que ela for criada
        to.value = "";
        openFolder(null, scope, async (nova) => {
          await moveCards(sel, nova.id, `${plural(sel.length, "card movido", "cards movidos")} para ${nova.name}.`);
          selecting = false; selected.clear(); selDelConfirm = false;
        });
        return;
      }
      const f = folderById(id);
      await moveCards(sel, f ? f.id : null, `${plural(sel.length, "card movido", "cards movidos")} ${f ? "para " + f.name : "para Sem pasta"}.`);
      selecting = false; selected.clear(); selDelConfirm = false; render();
    });
    const art = el("input", { type: "text", list: "artistList", placeholder: "Grupo de K-pop", maxlength: "60", "aria-label": "Grupo de K-pop para os selecionados" });
    if (!sel.length) selDelConfirm = false;
    if (selDelConfirm) {
      // confirmação do "Excluir": diz quantos saem e o que acontece com os que vieram de compra
      const compras = sel.filter(isBuy), outros = sel.length - compras.length;
      const partes = [];
      if (outros) partes.push(`${plural(outros, "card vai ser apagado", "cards vão ser apagados")}, com ${outros === 1 ? "a foto" : "as fotos"}.`);
      if (compras.length) partes.push(`${plural(compras.length, "card veio", "cards vieram")} de compra: ${compras.length === 1 ? "sai" : "saem"} só do Binder, e ${compras.length === 1 ? "a compra continua" : "as compras continuam"} em Compras › Concluídas.`);
      bar.replaceChildren(el("div", { class: "confirm selbar-del", role: "alert" },
        el("span", { text: `Excluir ${plural(sel.length, "card selecionado", "cards selecionados")}? ${partes.join(" ")}${outros ? " Isso não tem volta." : ""}` }),
        el("button", { class: "btn-danger strong", type: "button", id: "bSelDelGo", text: outros ? "Sim, excluir" : "Sim, tirar do Binder", onclick: () => excluirSelecionados(sel) }),
        el("button", { class: "btn-ghost", type: "button", text: "Cancelar", onclick: () => { selDelConfirm = false; render(); } })));
      return;
    }
    bar.replaceChildren(
      el("span", { class: "selbar-n", text: plural(sel.length, "selecionado", "selecionados") }),
      to,
      el("div", { class: "selbar-art" }, art, el("button", { class: "btn-ghost btn-sm", type: "button", text: "Definir grupo", disabled: sel.length ? null : "",
        onclick: async () => { const a = artistName(art.value); if (!a) return art.focus(); await patchMany(sel, { artist: a }, `Grupo ${a} definido em ${plural(sel.length, "card", "cards")}.`); selecting = false; selected.clear(); selDelConfirm = false; bFilt.artist = ""; render(); } })),
      el("button", { class: "btn-danger btn-sm", type: "button", id: "bSelDel", text: "Excluir", disabled: sel.length ? null : "", onclick: () => { selDelConfirm = true; render(); } }),
      el("button", { class: "icon-btn", type: "button", text: "Cancelar", onclick: () => { selecting = false; selected.clear(); selDelConfirm = false; render(); } }));
  }
}

// "Excluir" da seleção: apaga os cards do Binder e da Wishlist de uma vez (de 100 em 100, o máximo da API)
// e tira do Binder os que vieram de compra, sem apagar a compra (o mesmo que "Tirar só do Binder").
let excluindo = false;
async function excluirSelecionados(sel) {
  if (excluindo) return;
  excluindo = true;
  const btn = $("bSelDelGo"); if (btn) { btn.disabled = true; btn.textContent = "Excluindo…"; }
  const compras = sel.filter(isBuy), apagar = sel.filter((c) => !isBuy(c));
  let apagados = 0;
  try {
    for (let i = 0; i < apagar.length; i += 100) {
      const lote = apagar.slice(i, i + 100);
      await api("/api/cards/apagar", { method: "POST", body: { ids: lote.map((c) => c.id) } });
      const ids = new Set(lote.map((c) => c.id));
      estado.cards = estado.cards.filter((c) => !ids.has(c.id));
      apagados += lote.length;
    }
  } catch (err) {
    excluindo = false;
    toast(apagados ? `${plural(apagados, "card apagado", "cards apagados")}, mas o resto não deu. Tente de novo.` : "Não foi possível excluir. Tente de novo.");
    selDelConfirm = false; selected.clear(); render();
    return;
  }
  if (compras.length) await patchMany(compras, { in_binder: false });
  excluindo = false;
  selecting = false; selected.clear(); selDelConfirm = false;
  const partes = [];
  if (apagados) partes.push(plural(apagados, "card apagado", "cards apagados"));
  if (compras.length) partes.push(`${plural(compras.length, "compra tirada", "compras tiradas")} do Binder`);
  toast(partes.join(" e ") + ".");
  render();
}
