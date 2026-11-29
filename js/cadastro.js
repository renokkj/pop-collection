// Formulário de compra: cadastrar um ou vários photocards, editar e registrar o que veio da Wishlist.
import { $, el, toast } from "./base.js";
import { dropPhotos, shrink, signPhotos, uploadPhoto } from "./fotos.js";
import { addGroupLocal, cents, fees, grp, hasToGom, isIntl, kindLabel, money, stage, taxLabel, toGomLabel } from "./contas.js";
import { api } from "./api.js";
import { estado } from "./estado.js";
import { fFolder } from "./binder.js";
import { artistName, go, plural, today } from "./telas.js";
import { render } from "./render.js";

// ---------- peças do formulário ----------
export const radio = (name) => (document.querySelector(`input[name=${name}]:checked`) || {}).value;
export const setRadio = (name, v) => document.querySelectorAll(`input[name=${name}]`).forEach((r) => (r.checked = r.value === v));
const moneyInput = (extra = {}) => el("input", { type: "number", inputmode: "decimal", min: "0", step: "0.01", placeholder: "0,00", ...extra });
export const HINT = {
  "individual-nacional": "Só o frete da GOM até você.",
  "individual-internacional": "Dois fretes: do país de origem até a GOM e da GOM até você. A taxa de importação é opcional e pode ser adicionada depois, em Editar.",
  "ceg-nacional": "O frete da seller até a GOM é dividido: informe só a sua parte. O frete da GOM até você é só seu.",
  "ceg-internacional": "O frete até a GOM e as taxas são divididos conforme as regras da GOM: informe só a sua parte. O frete da GOM até você é só seu.",
};

// campos de frete e taxa (usados no card sem pedido e no pedido); campos escondidos contam como zero
export function feeInputs(onInput) {
  const f = { toGom: moneyInput(), tax: moneyInput(), ship: moneyInput(), toGomLabel: el("span"), taxLabel: el("span") };
  f.toGomWrap = el("label", { class: "f" }, f.toGomLabel, f.toGom);
  f.taxWrap = el("label", { class: "f" }, f.taxLabel, f.tax);
  f.shipWrap = el("label", { class: "f" }, el("span", { text: "Frete da GOM até você (R$)" }), f.ship);
  f.nodes = [f.toGomWrap, f.taxWrap, f.shipWrap];
  [f.toGom, f.tax, f.ship].forEach((i) => i.addEventListener("input", onInput));
  f.show = (t, o, on = true) => {
    f.toGomWrap.hidden = !on || !hasToGom(t, o);
    f.toGomLabel.textContent = toGomLabel(t, o) + " (R$)";
    f.taxWrap.hidden = !on || !isIntl(o);
    f.taxLabel.textContent = taxLabel(t) + " (opcional)";
    f.shipWrap.hidden = !on;
  };
  f.values = (t, o) => ({
    shipping_to_gom: hasToGom(t, o) ? cents(f.toGom.value) : 0,
    import_tax: isIntl(o) ? cents(f.tax.value) : 0,
    shipping: cents(f.ship.value),
  });
  f.sum = (t, o) => { const v = f.values(t, o); return cents(v.shipping_to_gom + v.import_tax + v.shipping); };
  f.fill = (src) => {
    f.toGom.value = Number(src.shipping_to_gom) || "";
    f.tax.value = Number(src.import_tax) || "";
    f.ship.value = Number(src.shipping) || "";
  };
  f.empty = () => !f.toGom.value && !f.tax.value && !f.ship.value;
  return f;
}

// ---------- cadastro de um ou mais photocards ----------
// Cada card tem foto, nome, vendedor e preço próprios. O tipo e a origem valem para todos.
// Com pedido, os fretes e a taxa ficam no pedido; sem pedido, cada card tem os seus.
let entries = [];
const fGroupFees = feeInputs(updateFormTotal);
$("fGroupFeeFields").append(...fGroupFees.nodes);

function makeEntry() {
  const e = { photoBlob: null, previewUrl: null, path: null };
  e.name = el("input", { type: "text", placeholder: "ex.: Jisoo · Born Pink · POB Weverse", required: "", maxlength: "120" });
  e.artist = el("input", { type: "text", list: "artistList", placeholder: "ex.: aespa, TWICE", maxlength: "60" });
  e.seller = el("input", { type: "text", list: "sellerList", placeholder: "ex.: GOM, Shopee", maxlength: "80" });
  e.price = moneyInput({ required: "" });
  e.price.addEventListener("input", updateFormTotal);
  e.fees = feeInputs(updateFormTotal);
  e.file = el("input", { type: "file", accept: "image/*", "aria-label": "Foto do photocard (opcional)" });
  e.dropText = el("span", {}, "+ foto", el("br"), "(opcional)", ...(PASTE_KEY ? [el("small", { class: "paste-tip", text: `ou ${PASTE_KEY}` })] : []));
  e.drop = el("label", { class: "drop", title: "Foto opcional" }, e.dropText, e.file);
  e.file.addEventListener("change", () => {
    const file = e.file.files && e.file.files[0];
    if (file) setPhoto(e, file);
  });
  e.num = el("span", { class: "entry-n" });
  e.removeBtn = el("button", { class: "icon-btn", type: "button", text: "Remover", onclick: () => removeEntry(e) });
  e.head = el("div", { class: "entry-head" }, e.num, e.removeBtn);
  e.node = el("div", { class: "entry" }, e.head, e.drop,
    el("div", { class: "fields" },
      el("label", { class: "f name" }, "Nome do photocard", e.name),
      el("label", { class: "f artist" }, "Grupo de K-pop", e.artist),
      el("label", { class: "f seller" }, "Onde comprou (vendedor)", e.seller),
      (e.priceWrap = el("label", { class: "f" }, "Preço (R$)", e.price)),
      ...e.fees.nodes));
  return e;
}
export async function setPhoto(e, file) {
  try {
    e.photoBlob = await shrink(file);
    if (e.previewUrl) URL.revokeObjectURL(e.previewUrl);
    e.previewUrl = URL.createObjectURL(e.photoBlob);
    showPhoto(e, e.previewUrl);
  } catch (err) { e.photoBlob = null; toast("Não deu para ler essa imagem. Tente um JPG ou PNG."); }
}
// Ctrl+V / Cmd+V com uma imagem copiada: vai para o card em que a pessoa está
// (o campo com o cursor ou o último em que clicou); sem isso, para o primeiro card sem foto.
export const PASTE_KEY = matchMedia("(hover: hover) and (pointer: fine)").matches ? (/Mac|iPhone|iPad/.test(navigator.platform) ? "Cmd+V" : "Ctrl+V") : "";
let lastEntry = null;
$("entries").addEventListener("focusin", (ev) => { lastEntry = entries.find((x) => x.node.contains(ev.target)) || lastEntry; });
$("entries").addEventListener("pointerdown", (ev) => { lastEntry = entries.find((x) => x.node.contains(ev.target)) || lastEntry; });
export function pastedImage(ev) {
  const items = [...((ev.clipboardData && ev.clipboardData.items) || [])];
  const it = items.find((i) => i.kind === "file" && /^image\//.test(i.type));
  return it ? it.getAsFile() : null;
}
export function showPhoto(e, src) {
  let img = e.drop.querySelector("img");
  if (!img) { img = el("img", { alt: "" }); e.drop.prepend(img); }
  img.src = src;
  e.dropText.hidden = true;
}
function addEntry(focus) {
  const prev = entries[entries.length - 1];
  const e = makeEntry();
  entries.push(e);
  if (prev && prev.seller.value) e.seller.value = prev.seller.value;
  if (prev && prev.artist.value) e.artist.value = prev.artist.value;
  $("entries").append(e.node);
  // dois ou mais cards: sugere juntar num pedido novo, levando os fretes já digitados
  if (entries.length === 2 && !estado.groupTouched && $("fGroup").value === "") {
    $("fGroup").value = "new";
    if (fGroupFees.empty()) fGroupFees.fill(prev.fees.values(radio("fType"), radio("fOrigin")));
  }
  updateKindFields();
  if (focus) e.name.focus();
}
function removeEntry(e) {
  if (entries.length < 2) return;
  if (e.previewUrl) URL.revokeObjectURL(e.previewUrl);
  e.node.remove();
  entries = entries.filter((x) => x !== e);
  updateKindFields();
}
$("addEntry").addEventListener("click", () => addEntry(true));

function fillGroupSelect() {
  const sel = $("fGroup"), cur = sel.value;
  $("fGroupList").replaceChildren(...estado.groups.map((g) => el("option", { value: g.id, text: g.name })));
  $("fGroupList").hidden = !estado.groups.length;
  sel.value = cur === "new" || estado.groupsById.has(cur) ? cur : "";
}
$("fGroup").addEventListener("change", () => {
  estado.groupTouched = true;
  if ($("fGroup").value === "new" && fGroupFees.empty() && entries.length === 1 && !estado.editing)
    fGroupFees.fill(entries[0].fees.values(radio("fType"), radio("fOrigin")));
  updateKindFields();
  if ($("fGroup").value === "new") $("fGroupName").focus();
});

// tipo e origem do que está sendo cadastrado (num pedido existente, vêm do pedido)
function formKind() {
  const mode = $("fGroup").value;
  const g = mode && mode !== "new" ? estado.groupsById.get(mode) : null;
  return { mode, g, gift: $("fGift").checked, t: g ? g.purchase_type : radio("fType") || "individual", o: g ? g.origin : radio("fOrigin") || "nacional" };
}
export function updateKindFields() {
  const { mode, g, gift, t, o } = formKind();
  // presente num pedido novo: o tipo e a origem valem para o pedido (e os fretes dele)
  $("fTypeWrap").hidden = $("fOriginWrap").hidden = !!g || (gift && mode !== "new");
  $("fHint").textContent = gift ? "Presente: o card não tem custo nenhum e vai direto para a aba Chegada. Num grupo, ele não muda os fretes do grupo." : g ? "" : HINT[t + "-" + o];
  $("fGroupNameWrap").hidden = mode !== "new";
  $("fGroupName").required = mode === "new";
  $("fGroupFees").hidden = mode !== "new";
  fGroupFees.show(t, o);
  entries.forEach((e, i) => {
    e.fees.show(t, o, !mode && !gift);
    e.priceWrap.hidden = gift;
    e.price.required = !gift;
    e.artist.required = !estado.editing;
    e.num.textContent = "Photocard " + (i + 1);
    e.head.hidden = entries.length === 1;
  });
  $("addEntry").hidden = !!estado.editing;
  let hint = "";
  if (g) hint = `${kindLabel(g)}. Os fretes e a taxa já estão no grupo "${g.name}": aqui vai só o preço de cada card.`;
  else if (mode === "new") hint = "Cada card guarda nome, vendedor, preço e foto. Os fretes e a taxa ficam no grupo.";
  else if (entries.length > 1) hint = "Sem grupo, cada card tem os próprios fretes.";
  if (estado.editing && mode && !estado.editing.group_id && fees(estado.editing) > 0)
    hint += ` Os fretes que estavam neste card (${money(fees(estado.editing))}) ficam guardados, mas deixam de contar enquanto ele estiver no grupo.`;
  $("fGroupHint").textContent = hint;
  formLabels();
  updateFormTotal();
}
function updateFormTotal() {
  const { mode, gift, t, o } = formKind();
  let sum = gift ? 0 : entries.reduce((s, e) => s + cents(e.price.value) + (mode ? 0 : e.fees.sum(t, o)), 0);
  if (mode === "new") sum += fGroupFees.sum(t, o);
  $("fTotal").textContent = money(sum);
  $("fTotalLabel").textContent = mode === "new" ? "Total do grupo" : mode ? (entries.length > 1 ? "Preço dos cards" : "Preço do card") : "Total";
}
document.querySelectorAll("input[name=fType], input[name=fOrigin]").forEach((r) => r.addEventListener("change", updateKindFields));
$("fGift").addEventListener("change", updateKindFields);

export function formLabels() {
  const n = entries.length;
  const acq = estado.editing && estado.editing.kind === "wishlist"; // "Adquiri este photocard": vira compra
  $("fSubmit").textContent = estado.editing && !acq ? "Salvar alterações" : n > 1 ? `Registrar ${n} photocards` : "Registrar compra";
  const aba = $("fGift").checked ? "Chegada" : "Pagamento";
  $("formMsg").textContent = acq ? `Sai da Wishlist e entra na aba ${aba}.` : estado.editing ? "Editando: " + estado.editing.name : n > 1 ? `Os cards entram na aba ${aba}.` : `O card entra na aba ${aba}.`;
  $("addTitle").textContent = acq ? "Registrar como compra" : estado.editing ? "Editar compra" : "Registrar compra";
  $("addForm").classList.toggle("editing", !!estado.editing);
}

// ---------- janela do formulário ----------
const dlg = $("addDialog");
dlg.addEventListener("paste", (ev) => {
  const file = pastedImage(ev);
  if (!file || !entries.length) return;
  ev.preventDefault();
  const target = (entries.includes(lastEntry) && lastEntry) || entries.find((x) => !x.photoBlob && !x.drop.querySelector("img")) || entries[entries.length - 1];
  setPhoto(target, file);
});
function openForm() {
  fillGroupSelect();
  fFolder.refresh();
  updateKindFields();
  if (!dlg.open) dlg.showModal();
  entries[0].name.focus();
}
// fechar mantém o rascunho de cards novos; uma edição é descartada
export function closeForm() {
  if (estado.saving) return;
  if (dlg.open) dlg.close();
}
// fechar sem salvar (Cancelar, ✕, Esc ou clique fora) descarta o que foi digitado
dlg.addEventListener("close", () => { if (!estado.saving) resetForm(); });
dlg.addEventListener("cancel", (e) => { if (estado.saving) e.preventDefault(); }); // tecla Esc
dlg.addEventListener("click", (e) => { if (e.target === dlg) closeForm(); }); // clique fora da janela
$("addClose").addEventListener("click", closeForm);
export function openNewBuy() { if (estado.editing) resetForm(); openForm(); }
$("openAdd").addEventListener("click", openNewBuy);
export function startEdit(c) {
  if (estado.saving) return;
  resetForm();
  estado.editing = c;
  estado.groupTouched = true;
  fillGroupSelect();
  const e = entries[0];
  e.name.value = c.name;
  e.seller.value = c.seller || "";
  e.artist.value = c.artist || "";
  const acq = c.kind === "wishlist";
  $("fDate").value = acq ? today() : c.purchased_on || "";
  e.price.value = acq ? "" : Number(c.price);
  e.fees.fill(c);
  setRadio("fType", c.purchase_type || "individual");
  setRadio("fOrigin", c.origin || "nacional");
  $("fGroup").value = grp(c) ? c.group_id : "";
  $("fGift").checked = !!c.gift;
  fFolder.set(acq ? "" : c.folder_id); // pasta da Wishlist não vale no Binder
  const src = c.image_path && estado.photoUrls.get(c.image_path);
  if (src) showPhoto(e, src);
  openForm();
  if (acq) e.price.focus(); // da Wishlist: só falta o preço
}
$("fCancel").addEventListener("click", closeForm);
export function resetForm() {
  estado.editing = null; estado.groupTouched = false;
  entries.forEach((e) => { if (e.previewUrl) URL.revokeObjectURL(e.previewUrl); });
  entries = [];
  $("entries").replaceChildren();
  $("addForm").reset();
  $("fDate").value = today();
  if (typeof fFolder !== "undefined") fFolder.set("");
  addEntry(false);
}

$("addForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const { mode, gift, t, o } = formKind();
  const groupName = $("fGroupName").value.trim();
  if (mode === "new" && !groupName) { $("fGroupName").focus(); return; }
  const blank = entries.find((e) => !e.name.value.trim());
  if (blank) { blank.name.focus(); return; }
  const noArtist = !estado.editing && entries.find((e) => !e.artist.value.trim());
  if (noArtist) { noArtist.artist.focus(); return; }
  if (fFolder.needsName()) { fFolder.name.focus(); return; }
  const target = estado.editing;
  estado.saving = true;
  $("fSubmit").disabled = true; $("fCancel").disabled = true; $("formMsg").textContent = "Salvando…";
  let created = null;
  const uploaded = [];
  try {
    if (mode === "new") {
      created = await api("/api/grupos", { method: "POST", body: { name: groupName, purchase_type: t, origin: o, ...fGroupFees.values(t, o) } });
    }
    const g = created || (mode ? estado.groupsById.get(mode) : null);
    const folder_id = await fFolder.value();
    let photoFails = 0;
    await Promise.all(entries.map(async (e) => {
      e.path = null;
      if (!e.photoBlob) return;
      try { e.path = await uploadPhoto("card", e.photoBlob); uploaded.push(e.path); }
      catch (err) { photoFails++; }
    }));
    // num pedido, os fretes próprios do card não são tocados (ficam guardados)
    const values = (e) => {
      const base = { name: e.name.value.trim(), seller: e.seller.value.trim() || null, artist: artistName(e.artist.value),
        purchased_on: $("fDate").value || today(), folder_id };
      // presente: zera os valores e marca tudo como pago
      if (gift) return { ...base, gift: true, group_id: g ? g.id : null, purchase_type: g ? g.purchase_type : t, origin: g ? g.origin : o, price: 0, shipping: 0, shipping_to_gom: 0, import_tax: 0,
        paid_price: true, paid_shipping: true, paid_shipping_to_gom: true, paid_tax: true };
      const v = { ...base, gift: false, price: cents(e.price.value), group_id: g ? g.id : null };
      if (!g) Object.assign(v, { purchase_type: t, origin: o, ...e.fees.values(t, o) });
      // deixou de ser presente: os valores voltam a ser pagos normalmente
      if (target && target.gift) Object.assign(v, { paid_price: false, paid_shipping: false, paid_shipping_to_gom: false, paid_tax: false });
      return v;
    };
    const keepPreview = (e) => { if (e.path && e.previewUrl) { estado.photoUrls.set(e.path, e.previewUrl); e.previewUrl = null; } };

    if (target) {
      // edição: mantém os pagamentos e a aba do card; a foto só muda se uma nova foi enviada
      const e = entries[0], v = values(e);
      if (e.path) v.image_path = e.path;
      const acq = target.kind === "wishlist";
      // saiu da Wishlist: vira compra em Pagamento (ou Chegada, se for presente)
      if (acq) Object.assign(v, { kind: "compra", arrived: false, arrived_at: null, in_binder: true },
        gift ? {} : { paid_price: false, paid_shipping: false, paid_shipping_to_gom: false, paid_tax: false });
      const wasStage = stage(target);
      const data = await api("/api/cards/" + target.id, { method: "PATCH", body: v });
      if (created) addGroupLocal(created);
      Object.assign(target, data);
      const backToPay = wasStage === "arr" && stage(target) === "pay";
      keepPreview(e);
      estado.saving = false; resetForm(); closeForm();
      if (acq) { toast(`Saiu da Wishlist e virou compra em ${gift ? "Chegada" : "Pagamento"}.`); go("compras", gift ? "arr" : "pay"); return; }
      toast(photoFails ? "Dados salvos, mas a nova foto não foi enviada." : backToPay ? "Alterações salvas. O card voltou para Pagamento." : "Alterações salvas.");
      render();
      return;
    }
    const rows = entries.map((e) => {
      const v = { ...values(e), image_path: e.path };
      if (g && !gift) { v.purchase_type = g.purchase_type; v.origin = g.origin; }
      return v;
    });
    const data = await api("/api/cards/lote", { method: "POST", body: rows });
    if (created) addGroupLocal(created);
    entries.forEach(keepPreview);
    estado.cards.unshift(...data);
    const n = data.length;
    estado.saving = false; resetForm(); closeForm();
    const what = n > 1 ? `${n} photocards registrados` : "Compra registrada";
    toast((photoFails ? `${what}, mas ${plural(photoFails, "foto não foi enviada", "fotos não foram enviadas")}.` : `${what} em ${gift ? "Chegada" : "Pagamento"}.`) + (g ? ` Grupo: ${g.name}.` : ""));
    estado.tab = gift ? "arr" : "pay"; render();
    signPhotos().then(render);
  } catch (err) {
    dropPhotos(uploaded);
    if (created) api("/api/grupos/" + created.id, { method: "DELETE" }).catch(() => {});
    toast("Não foi possível salvar. Tente de novo.");
  } finally {
    estado.saving = false;
    $("fSubmit").disabled = false; $("fCancel").disabled = false; formLabels();
  }
});
