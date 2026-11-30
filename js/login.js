// Login, cadastro, nova senha, sair e a entrada no app.
import { $, notice, show, toast } from "./base.js";
import { photoExp } from "./fotos.js";
import { setGroups } from "./contas.js";
import { api, sb } from "./api.js";
import { estado } from "./estado.js";
import { loadAll } from "./dados.js";
import { closeForm, resetForm } from "./cadastro.js";
import { closeGroups } from "./grupos.js";
import { openSetup } from "./perfil.js";
import { loadNotifs } from "./social.js";
import { applyHash } from "./telas.js";
import { render } from "./render.js";
import { apagarCopias, lerCopia, semInternet } from "./offline.js";

// ---------- login / cadastro ----------
let mode = "login";
export function setMode(m) {
  mode = m;
  document.querySelectorAll("#authView .tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === m)));
  $("aSubmit").textContent = m === "login" ? "Entrar" : m === "signup" ? "Criar conta" : "Enviar link de recuperação";
  $("aPassWrap").hidden = m === "forgot";
  $("aPass").required = m !== "forgot";
  $("aPass").autocomplete = m === "signup" ? "new-password" : "current-password";
  // senha forte só para criar conta: quem já tem conta com senha antiga continua entrando normalmente
  if (m === "signup") $("aPass").minLength = SENHA_MINIMA; else $("aPass").removeAttribute("minlength");
  $("aPassHint").hidden = m !== "signup";
  $("aForgot").textContent = m === "forgot" ? "Voltar para o login" : "Esqueci minha senha";
  $("aForgot").hidden = m === "signup";
  authMsg("");
}
export function authMsg(text, kind = "err", el = "aMsg") {
  const m = $(el); m.textContent = text; m.className = "msg " + kind; m.hidden = !text;
}
const PT_ERR = {
  "Invalid login credentials": "E-mail ou senha incorretos.",
  "Email not confirmed": "Confirme seu e-mail pelo link que enviamos antes de entrar.",
  "User already registered": "Já existe uma conta com esse e-mail. Use a aba Entrar.",
};
// a mesma regra do Supabase (Authentication → Sign In / Providers → Email): 8 caracteres, com letras e números
const SENHA_MINIMA = 8;
const SENHA_FRACA = "A senha precisa ter pelo menos 8 caracteres, com letras e números.";
export const senhaForte = (s) => s.length >= SENHA_MINIMA && /\p{L}/u.test(s) && /\d/.test(s);
const ptError = (e) => PT_ERR[e?.message] || (e?.code === "weak_password" ? SENHA_FRACA : null) || (e?.status === 429 ? "Muitas tentativas. Espere um pouco e tente de novo." : "Não deu certo: " + (e?.message || "erro desconhecido"));

document.querySelectorAll("#authView .tabs button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
$("aForgot").addEventListener("click", () => setMode(mode === "forgot" ? "login" : "forgot"));

$("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("aEmail").value.trim(), password = $("aPass").value;
  const btn = $("aSubmit"); btn.disabled = true; authMsg("");
  const redirectTo = location.origin + location.pathname;
  try {
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else if (mode === "signup") {
      if (!senhaForte(password)) { authMsg(SENHA_FRACA); return; }
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
      if (error) throw error;
      if (!data.session) authMsg("Conta criada! Enviamos um link para " + email + ". Confirme o e-mail e depois entre.", "ok");
    } else {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      authMsg("Se esse e-mail tiver conta, você vai receber um link para criar uma nova senha.", "ok");
    }
  } catch (err) { authMsg(ptError(err)); }
  finally { btn.disabled = false; }
});

$("resetForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!senhaForte($("rPass").value)) return authMsg(SENHA_FRACA, "err", "rMsg");
  const { error } = await sb.auth.updateUser({ password: $("rPass").value });
  if (error) return authMsg(ptError(error), "err", "rMsg");
  history.replaceState(null, "", location.pathname);
  toast("Senha atualizada.");
  enterApp();
});

// Sair: apaga a sessão deste aparelho. Se o Supabase não responder (rede, sessão travada),
// limpa a sessão guardada no navegador e recarrega, para nunca ficar logada sem querer.
export const logout = async () => {
  await apagarCopias(); // a cópia guardada para usar sem internet sai junto
  const forceOut = () => {
    try { Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)); } catch (e) {}
    location.replace(location.pathname);
  };
  try {
    const res = await Promise.race([sb.auth.signOut({ scope: "local" }), new Promise((r) => setTimeout(() => r({ error: "timeout" }), 4000))]);
    if (res && res.error) forceOut();
  } catch (e) { forceOut(); }
};
$("psLogout").addEventListener("click", logout);

sb.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") { estado.user = session?.user || null; show("resetView"); return; }
  const next = session?.user || null;
  if (next && (!estado.user || estado.user.id !== next.id)) { estado.user = next; enterApp(); }
  else if (!next) { estado.user = null; estado.profile = null; estado.visit = null; estado.myFollowing = null; estado.notifRows = []; estado.unreadN = 0; estado.cards = []; setGroups([]); estado.photoUrls = new Map(); photoExp.clear(); estado.saving = false; closeForm(); resetForm(); closeGroups(); setMode("login"); show("authView"); }
});

// Antes do app: o perfil, pela API. Sem perfil (404), a pessoa cria o @username primeiro.
// Se a API não responder, o app abre mesmo assim, com um aviso.
export async function enterApp() {
  const me = estado.user;
  show("appView");
  estado.loading = true; render();
  const slow = setTimeout(() => notice("Acordando o servidor do Pop Collection… pode levar até um minuto."), 5000);
  let failed = false;
  try { estado.profile = await api("/api/perfil"); }
  catch (err) {
    estado.profile = null; failed = err.status !== 404;
    // sem internet: o perfil da última cópia
    const copia = semInternet(err) && lerCopia(me.id);
    if (copia && copia.perfil) { estado.profile = copia.perfil; failed = false; }
  }
  finally { clearTimeout(slow); }
  if (estado.user !== me) return;
  if (!estado.profile && !failed) { openSetup(); return; }
  if (estado.profile) { estado.followN = { seguidores: estado.profile.followers, seguindo: estado.profile.following }; loadNotifs(); }
  await loadAll();
  if (location.hash.startsWith("#@")) { estado.visit = null; applyHash(); render(); }
  if (failed) notice("Não consegui carregar seu perfil agora. Confira a conexão e recarregue a página.");
}
