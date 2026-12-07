// Login, cadastro, nova senha, sair e a entrada no app.
import { $, notice, show, toast } from "./base.js";
import { photoExp } from "./fotos.js";
import { setGroups } from "./contas.js";
import { api, apiPublica, sb } from "./api.js";
import { estado } from "./estado.js";
import { loadAll, mostrarCopia } from "./dados.js";
import { closeForm, resetForm } from "./cadastro.js";
import { closeGroups } from "./grupos.js";
import { cleanUser, openSetup, userChecker, userProblem } from "./perfil.js";
import { loadNotifs } from "./social.js";
import { applyHash } from "./telas.js";
import { render } from "./render.js";
import { apagarCopias, lerCopia, semInternet } from "./offline.js";
import { abrirDemo } from "./demo.js";

// ---------- login / cadastro ----------
let mode = "login";
// no cadastro ainda não tem login: o @usuário é conferido pela rota pública da API
let userCheck = null;
const livreNoCadastro = (u) => apiPublica("/api/publico/usuario-disponivel?username=" + encodeURIComponent(u));
// "isa@exemplo.com" é e-mail; "isa.collects" ou "@isa.collects" é @usuário
const ehEmail = (v) => /^[^@\s]+@[^@\s]+$/.test(v);
export function setMode(m) {
  mode = m;
  document.querySelectorAll("#authView .tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === m)));
  $("aSubmit").textContent = m === "login" ? "Entrar" : m === "signup" ? "Criar conta" : "Enviar link de recuperação";
  // Entrar aceita e-mail ou @usuário; criar conta pede os dois; recuperar a senha, só o e-mail
  $("aEmailLabel").textContent = m === "login" ? "E-mail ou usuário" : "E-mail";
  $("aEmail").type = m === "login" ? "text" : "email";
  $("aEmail").autocomplete = m === "login" ? "username" : "email";
  $("aUserWrap").hidden = m !== "signup";
  $("aUser").required = m === "signup";
  if (m === "signup" && !userCheck) userCheck = userChecker($("aUser"), $("aUserMsg"), "Letras minúsculas, números, ponto e sublinhado.", livreNoCadastro);
  $("aPassWrap").hidden = m === "forgot";
  $("aPass").required = m !== "forgot";
  $("aPass").autocomplete = m === "signup" ? "new-password" : "current-password";
  // senha forte só para criar conta: quem já tem conta com senha antiga continua entrando normalmente
  if (m === "signup") $("aPass").minLength = SENHA_MINIMA; else $("aPass").removeAttribute("minlength");
  $("aPassHint").hidden = m !== "signup";
  $("aForgot").textContent = m === "forgot" ? "Voltar para o login" : "Esqueci minha senha";
  $("aForgot").hidden = m === "signup";
  authMsg(""); $("aResend").hidden = true;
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
export const SENHA_FRACA = "A senha precisa ter pelo menos 8 caracteres, com letras e números.";
export const senhaForte = (s) => s.length >= SENHA_MINIMA && /\p{L}/u.test(s) && /\d/.test(s);
// erros da API (login pelo @usuário) já chegam em português
const PT_CODIGO = {
  mfa_verification_failed: "Código incorreto. Confira o app autenticador e tente de novo.",
  mfa_challenge_expired: "O código venceu. Digite o código novo que aparece no app.",
  weak_password: SENHA_FRACA,
};
export const ptError = (e) => e?.problem?.detail || PT_ERR[e?.message] || PT_CODIGO[e?.code] || (e?.status === 429 ? "Muitas tentativas. Espere um pouco e tente de novo." : "Não deu certo: " + (e?.message || "erro desconhecido"));

document.querySelectorAll("#authView .tabs button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
$("aForgot").addEventListener("click", () => setMode(mode === "forgot" ? "login" : "forgot"));

$("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("aEmail").value.trim(), password = $("aPass").value;
  const btn = $("aSubmit"); btn.disabled = true; authMsg(""); $("aResend").hidden = true;
  const redirectTo = location.origin + location.pathname;
  try {
    if (mode === "login" && !ehEmail(email)) {
      // pelo @usuário: a API confere a senha e devolve só a sessão (o e-mail da conta nunca vem para o site)
      const usuario = cleanUser(email);
      if (!usuario) { authMsg("Escreva seu e-mail ou nome de usuário."); return; }
      const slow = setTimeout(() => authMsg("Acordando o servidor do Pop Collection… pode levar até um minuto.", "ok"), 5000);
      let sessao;
      try { sessao = await apiPublica("/api/publico/entrar", { method: "POST", body: { usuario, senha: password } }); }
      catch (err) {
        if (!err.problem?.detail) err.problem = { detail: "Não consegui falar com o servidor agora. Tente de novo ou entre com o e-mail." };
        throw err;
      } finally { clearTimeout(slow); }
      authMsg("");
      const { error } = await sb.auth.setSession(sessao);
      if (error) throw error;
    } else if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else if (mode === "signup") {
      const username = cleanUser($("aUser").value);
      const bad = username ? userProblem(username) : "Escolha um nome de usuário.";
      if (bad) { authMsg(bad); $("aUser").focus(); return; }
      if (!senhaForte(password)) { authMsg(SENHA_FRACA); return; }
      const livre = await livreNoCadastro(username).catch(() => null);
      if (livre && !livre.disponivel) { authMsg(`@${username} já está em uso. Escolha outro.`); $("aUser").focus(); return; }
      // o @usuário fica guardado na conta e preenche a tela "Crie o perfil" no primeiro acesso
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo, data: { username } } });
      if (error) throw error;
      if (!data.session) { authMsg("Conta criada! Enviamos um link para " + email + ". Confirme o e-mail e depois entre.", "ok"); $("aResend").hidden = false; }
    } else {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      authMsg("Se esse e-mail tiver conta, você vai receber um link para criar uma nova senha.", "ok");
    }
  } catch (err) {
    authMsg(ptError(err));
    // e-mail ainda não confirmado: pelo e-mail dá para pedir o link de novo; pelo @usuário o site não sabe o e-mail
    if (err?.message === "Email not confirmed" || err?.code === "email_not_confirmed") $("aResend").hidden = false;
    else if (err?.status === 403 && mode === "login" && !ehEmail(email)) authMsg(ptError(err) + " Para receber o link de novo, entre com o e-mail.");
  }
  finally { btn.disabled = false; }
});

// "Reenviar o e-mail de confirmação": para quem criou a conta e perdeu ou não recebeu o link
$("aResend").addEventListener("click", async () => {
  const email = $("aEmail").value.trim();
  if (!ehEmail(email)) { authMsg("Escreva o e-mail da conta para receber o link de novo."); return $("aEmail").focus(); }
  const btn = $("aResend"); btn.disabled = true;
  try {
    const { error } = await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: location.origin + location.pathname } });
    if (error) throw error;
    authMsg("Se essa conta ainda não foi confirmada, enviamos o link de novo para " + email + ". Confira também o spam.", "ok");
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

// ---------- login em duas etapas (2FA) ----------
// O Supabase marca no token quanto a pessoa já provou: "aal1" (só a senha) ou "aal2" (senha + código).
const aalDoToken = (t) => {
  try { return JSON.parse(atob(String(t).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal || null; } catch (e) { return null; }
};
/** O app autenticador já confirmado da conta (ou null, sem 2FA). */
export const fatorAtivo = (user) => ((user && user.factors) || []).find((f) => f.factor_type === "totp" && f.status === "verified") || null;
const precisaDoCodigo = (s) => !!(s && fatorAtivo(s.user) && aalDoToken(s.access_token) !== "aal2");
/** Só os 6 números (o app às vezes mostra "123 456"). */
export const soDigitos = (v) => String(v || "").replace(/\D/g, "");

let depoisDoCodigo = "app";
// destino: "app" (abre o app) ou "reset" (link de nova senha: depois do código, a tela de nova senha)
function pedirCodigo(destino) {
  depoisDoCodigo = destino;
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  $("mfaForm").reset(); authMsg("", "err", "mfaMsg");
  show("mfaView");
  $("mfaCode").focus();
}
$("mfaForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = soDigitos($("mfaCode").value);
  if (code.length !== 6) { authMsg("Digite os 6 números que aparecem no app.", "err", "mfaMsg"); return $("mfaCode").focus(); }
  const btn = $("mfaGo"); btn.disabled = true; authMsg("", "err", "mfaMsg");
  try {
    // a lista vem do Supabase (e não da sessão guardada), para valer também quando o 2FA foi ligado em outro aparelho
    const { data, error: erroLista } = await sb.auth.mfa.listFactors();
    if (erroLista) throw erroLista;
    const fator = data.totp[0];
    if (fator) {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: fator.id, code });
      if (error) throw error;
    }
    const { data: atual } = await sb.auth.getSession();
    estado.user = atual.session ? atual.session.user : estado.user;
    notice("");
    if (depoisDoCodigo === "reset") show("resetView"); else enterApp();
  } catch (err) {
    authMsg(ptError(err), "err", "mfaMsg");
    $("mfaCode").select();
  } finally { btn.disabled = false; }
});
$("mfaOut").addEventListener("click", () => logout());
// a API recusou por falta do código (o 2FA foi ligado com esta sessão já aberta)
window.addEventListener("pop:2fa-pendente", () => { if ($("mfaView").hidden) pedirCodigo("app"); });

// ---------- modo demonstração ----------
// O app com a coleção de exemplo da Luna, sem conta: tudo fica só nesta aba (js/demo.js).
export async function entrarNaDemo() {
  estado.demo = true;
  document.body.classList.add("em-demo");
  try { estado.user = await abrirDemo(); }
  catch (e) {
    estado.demo = false; document.body.classList.remove("em-demo");
    show("authView"); authMsg("Não consegui abrir a demonstração agora. Confira a conexão e tente de novo.");
    return;
  }
  $("demoBar").hidden = false;
  enterApp();
}
$("aDemo").addEventListener("click", entrarNaDemo);
$("demoOut").addEventListener("click", () => logout());

// Sair: apaga a sessão deste aparelho. Se o Supabase não responder (rede, sessão travada),
// limpa a sessão guardada no navegador e recarrega, para nunca ficar logada sem querer.
export const logout = async () => {
  // na demonstração não há conta: sair é só recarregar a página sem a coleção de exemplo
  if (estado.demo) { location.replace(location.pathname); return; }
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
  if (estado.demo) return; // na demonstração, a conta de verdade (se houver) fica de lado
  // o código acabou de ser confirmado: quem pediu o código (tela do código ou Configurações) continua dali
  if (event === "MFA_CHALLENGE_VERIFIED") return;
  if (event === "PASSWORD_RECOVERY") {
    estado.user = session?.user || null;
    if (precisaDoCodigo(session)) pedirCodigo("reset"); else show("resetView");
    return;
  }
  const next = session?.user || null;
  // entrou só com a senha (ou o link) e tem o login em duas etapas: falta o código
  if (next && precisaDoCodigo(session)) { if ($("mfaView").hidden) pedirCodigo("app"); return; }
  if (next && (!estado.user || estado.user.id !== next.id)) { estado.user = next; enterApp(); }
  else if (!next) { estado.user = null; estado.profile = null; estado.visit = null; estado.myFollowing = null; estado.notifRows = []; estado.unreadN = 0; estado.cards = []; setGroups([]); estado.photoUrls = new Map(); photoExp.clear(); estado.saving = false; closeForm(); resetForm(); closeGroups(); setMode("login"); show("authView"); }
});

// Antes do app: o perfil, pela API. Sem perfil (404), a pessoa cria o @username primeiro.
// Se a API não responder, o app abre mesmo assim, com um aviso.
// Com uma cópia guardada neste aparelho, o app já abre com ela, e a API atualiza por trás.
// O perfil e a coleção são pedidos ao mesmo tempo (cada ida e volta até a API leva um tempo).
export async function enterApp() {
  const me = estado.user;
  show("appView");
  const guardada = lerCopia(me.id);
  const naHora = !!(guardada && guardada.perfil && guardada.col);
  if (naHora) mostrarCopia(guardada);
  else { estado.loading = true; render(); }
  const colecao = api("/api/colecao");
  colecao.catch(() => {}); // o erro é tratado no loadAll
  const slow = naHora ? 0 : setTimeout(() => notice("Acordando o servidor do Pop Collection… pode levar até 3 minutos."), 5000);
  let failed = false;
  try { estado.profile = await api("/api/perfil"); }
  catch (err) {
    estado.profile = null; failed = err.status !== 404;
    // sem internet: o perfil da última cópia
    const copia = semInternet(err) && lerCopia(me.id);
    if (copia && copia.perfil) { estado.profile = copia.perfil; failed = false; }
    // a API não respondeu, mas a cópia já está na tela: continua com ela
    else if (naHora && failed) estado.profile = guardada.perfil;
  }
  finally { clearTimeout(slow); }
  if (estado.user !== me) return;
  if (!estado.profile && !failed) { openSetup(); return; }
  if (estado.profile) { estado.followN = { seguidores: estado.profile.followers, seguindo: estado.profile.following }; loadNotifs(); }
  await loadAll(colecao);
  if (location.hash.startsWith("#@")) { estado.visit = null; applyHash(); render(); }
  if (failed) notice("Não consegui carregar seu perfil agora. Confira a conexão e recarregue a página.");
}
