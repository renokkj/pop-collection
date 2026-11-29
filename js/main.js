// Entrada do site. Sem o config.js preenchido (ou sem o supabase-js), mostra a tela de configuração;
// senão, carrega o app (js/app.js e os módulos que ele usa).
const cfg = window.PHOTOCARDS_CONFIG || {};
if (!window.supabase || !cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes("SEU-PROJETO")) {
  ["authView", "resetView", "appView", "setupView", "profileSetupView"].forEach((v) => (document.getElementById(v).hidden = v !== "setupView"));
} else {
  import("./app.js");
}
