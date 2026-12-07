// Peças usadas em todo o site: $ (achar elemento), el (criar elemento), dinheiro e avisos na tela.
export const $ = (id) => document.getElementById(id);
export const cfg = window.PHOTOCARDS_CONFIG || {};

const views = ["authView", "resetView", "appView", "setupView", "profileSetupView", "mfaView"];
export const show = (id) => views.forEach((v) => ($(v).hidden = v !== id));

export function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2600);
}
export function notice(msg) { const n = $("notice"); n.textContent = msg || ""; n.hidden = !msg; }

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    // pelo CSSOM, que a Content-Security-Policy deixa (um atributo style="..." seria bloqueado)
    else if (k === "style") n.style.cssText = v;
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) n.append(k);
  return n;
}
