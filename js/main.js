// Entrada do site. Sem o config.js preenchido (ou sem o supabase-js), mostra a tela de configuração;
// senão, carrega o app (js/app.js e os módulos que ele usa).
const cfg = window.PHOTOCARDS_CONFIG || {};
const VIEWS = ["authView", "resetView", "appView", "setupView", "profileSetupView", "frameView", "mfaView"];
const show = (id) => VIEWS.forEach((v) => (document.getElementById(v).hidden = v !== id));
// Dentro de um iframe de outro site, nada do app carrega: alguém poderia esconder a página por baixo
// de botões falsos e fazer a pessoa clicar sem ver ("clickjacking"). O GitHub Pages não deixa mandar o
// cabeçalho que bloqueia isso (X-Frame-Options / frame-ancestors), então a checagem fica aqui.
let dentroDeOutraPagina = true;
try { dentroDeOutraPagina = window.top !== window.self; } catch (e) {}
if (dentroDeOutraPagina) {
  document.getElementById("frameLink").href = location.href;
  show("frameView");
} else if (!window.supabase || !cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes("SEU-PROJETO")) {
  show("setupView");
} else {
  import("./app.js");
}
