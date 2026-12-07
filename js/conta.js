// Configurações (no Perfil): a conta, sair, trocar a senha, login em duas etapas, baixar os próprios dados
// numa planilha e excluir a conta.
import { $, toast } from "./base.js";
import { api, conferirSenha, sb } from "./api.js";
import { estado } from "./estado.js";
import { SENHA_FRACA, authMsg, logout, ptError, senhaForte, soDigitos } from "./login.js";
import { today } from "./telas.js";

const CONFIRMA = "EXCLUIR";
const EXCLUIDA = "pop-conta-excluida";
const dlg = $("settingsDialog");
let busy = false;

function resetDelete() {
  $("stDelBox").hidden = true; $("stDelete").setAttribute("aria-expanded", "false");
  $("stDelIn").value = ""; $("stDelGo").disabled = true;
}
function resetPass() {
  $("stPassForm").hidden = true; $("stPass").setAttribute("aria-expanded", "false");
  $("stPassForm").reset(); authMsg("", "err", "stPassMsg");
}
export function openSettings() {
  $("stEmail").textContent = (estado.user && estado.user.email) || "";
  resetDelete(); resetPass(); reset2fa();
  if (!dlg.open) dlg.showModal();
  carregar2fa();
}
const closeSettings = () => { if (!busy && dlg.open) dlg.close(); };
// fechou no meio de ativar o 2FA: o app autenticador ainda não confirmado é descartado
dlg.addEventListener("close", () => reset2fa());
$("stClose").addEventListener("click", closeSettings);
dlg.addEventListener("cancel", (e) => { if (busy) e.preventDefault(); });
dlg.addEventListener("click", (e) => { if (e.target === dlg) closeSettings(); });
$("stLogout").addEventListener("click", () => { if (dlg.open) dlg.close(); logout(); });

// Trocar senha: confere a senha atual antes (entrando de novo com ela) e só então grava a nova.
// Assim, quem pegar o aparelho desbloqueado com a conta aberta não troca a senha sem saber a atual.
$("stPass").addEventListener("click", () => {
  if (!$("stPassForm").hidden) return resetPass();
  $("stPassUser").value = (estado.user && estado.user.email) || "";
  $("stPassForm").hidden = false; $("stPass").setAttribute("aria-expanded", "true");
  $("stPassOld").focus();
});
$("stPassCancel").addEventListener("click", () => { resetPass(); $("stPass").focus(); });
$("stPassForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const atual = $("stPassOld").value, nova = $("stPassNew").value, email = estado.user && estado.user.email;
  if (!senhaForte(nova)) { authMsg(SENHA_FRACA, "err", "stPassMsg"); return $("stPassNew").focus(); }
  if (nova === atual) { authMsg("A nova senha precisa ser diferente da atual.", "err", "stPassMsg"); return $("stPassNew").focus(); }
  if (!email || !navigator.onLine) return authMsg("Sem conexão agora. Tente de novo quando a internet voltar.", "err", "stPassMsg");
  const btn = $("stPassGo");
  busy = true; btn.disabled = true; btn.textContent = "Salvando…"; authMsg("", "err", "stPassMsg");
  const codigo = soDigitos($("stPassCode").value);
  if (fator2fa && codigo.length !== 6) { authMsg("Digite os 6 números do app autenticador.", "err", "stPassMsg"); return $("stPassCode").focus(); }
  try {
    if (!(await conferirSenha(email, atual))) { authMsg("A senha atual não confere.", "err", "stPassMsg"); $("stPassOld").focus(); return; }
    // com o login em duas etapas, trocar a senha também pede o código do app
    if (fator2fa) {
      const { error: erroCodigo } = await sb.auth.mfa.challengeAndVerify({ factorId: fator2fa.id, code: codigo });
      if (erroCodigo) { authMsg(ptError(erroCodigo), "err", "stPassMsg"); $("stPassCode").select(); return; }
    }
    const { error } = await sb.auth.updateUser({ password: nova });
    if (error) throw error;
    resetPass();
    toast("Senha trocada.");
  } catch (err) {
    authMsg(ptError(err), "err", "stPassMsg");
  } finally { busy = false; btn.disabled = false; btn.textContent = "Salvar nova senha"; }
});

// Login em duas etapas: ativar mostra o QR code e a chave do app autenticador e só vale depois de
// confirmar um código; desativar também pede um código. Tudo isso é do próprio Supabase Auth ("MFA TOTP").
let fator2fa = null; // o app autenticador já confirmado
let novoFator = null; // o que está sendo ativado agora, ainda sem confirmar
function mostrar2fa() {
  $("st2faOn").hidden = !fator2fa;
  $("st2fa").textContent = fator2fa ? "Desativar" : "Ativar";
  $("st2fa").disabled = false;
  $("stPassCodeWrap").hidden = !fator2fa;
}
async function carregar2fa() {
  $("st2fa").disabled = true;
  const { data, error } = await sb.auth.mfa.listFactors();
  if (error) return; // sem conexão: o botão fica desligado
  fator2fa = data.totp[0] || null;
  mostrar2fa();
}
function reset2fa() {
  $("st2faForm").hidden = true; $("st2fa").setAttribute("aria-expanded", "false");
  $("st2faForm").reset(); authMsg("", "err", "st2faMsg");
  $("st2faNovo").hidden = true; $("st2faQr").removeAttribute("src"); $("st2faKey").textContent = "";
  if (novoFator) { sb.auth.mfa.unenroll({ factorId: novoFator }).catch(() => {}); novoFator = null; }
}
$("st2fa").addEventListener("click", async () => {
  if (busy) return;
  if (!$("st2faForm").hidden) { reset2fa(); return; }
  const btn = $("st2fa");
  if (!fator2fa) {
    busy = true; btn.disabled = true; btn.textContent = "Preparando…";
    try {
      // tentativas antigas que não foram confirmadas atrapalham uma nova: saem antes
      const { data: lista, error: erroLista } = await sb.auth.mfa.listFactors();
      if (erroLista) throw erroLista;
      for (const f of lista.all) if (f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Pop Collection " + Date.now(), issuer: "Pop Collection" });
      if (error) throw error;
      novoFator = data.id;
      $("st2faQr").src = data.totp.qr_code;
      $("st2faKey").textContent = data.totp.secret;
      $("st2faNovo").hidden = false;
    } catch (err) {
      toast("Não consegui ativar agora: " + ptError(err).replace(/^Não deu certo: /, ""));
      return;
    } finally { busy = false; mostrar2fa(); }
  }
  $("st2faGo").textContent = fator2fa ? "Desativar" : "Ativar";
  $("st2faGo").className = (fator2fa ? "btn-danger strong" : "btn-primary") + " btn-sm";
  $("st2faForm").hidden = false; btn.setAttribute("aria-expanded", "true");
  $("st2faCode").focus();
});
$("st2faCancel").addEventListener("click", () => { reset2fa(); $("st2fa").focus(); });
$("st2faCopy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("st2faKey").textContent); toast("Chave copiada."); }
  catch (e) { toast("Não deu para copiar. Selecione a chave e copie."); }
});
$("st2faForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const code = soDigitos($("st2faCode").value);
  if (code.length !== 6) { authMsg("Digite os 6 números que aparecem no app.", "err", "st2faMsg"); return $("st2faCode").focus(); }
  const btn = $("st2faGo"), texto = btn.textContent;
  busy = true; btn.disabled = true; btn.textContent = "Conferindo…"; authMsg("", "err", "st2faMsg");
  try {
    if (novoFator) {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: novoFator, code });
      if (error) throw error;
      fator2fa = { id: novoFator }; novoFator = null;
      reset2fa(); mostrar2fa();
      toast("Login em duas etapas ativado.");
    } else if (fator2fa) {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: fator2fa.id, code });
      if (error) throw error;
      const { error: erroSair } = await sb.auth.mfa.unenroll({ factorId: fator2fa.id });
      if (erroSair) throw erroSair;
      fator2fa = null;
      reset2fa(); mostrar2fa();
      toast("Login em duas etapas desativado.");
    }
    $("st2fa").focus();
  } catch (err) {
    authMsg(ptError(err), "err", "st2faMsg");
    $("st2faCode").select();
  } finally { busy = false; btn.disabled = false; if (!$("st2faForm").hidden) btn.textContent = texto; }
});

$("stExport").addEventListener("click", async () => {
  if (busy) return;
  const btn = $("stExport");
  busy = true; btn.disabled = true; btn.textContent = "Preparando…";
  try {
    const csv = await api("/api/me/dados.csv", { raw: true });
    const url = URL.createObjectURL(csv);
    const a = Object.assign(document.createElement("a"), { href: url, download: `pop-collection-meus-dados-${today()}.csv` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast("Planilha baixada.");
  } catch (err) {
    toast("Não consegui baixar agora: " + (err?.problem?.detail || "confira a conexão e tente de novo."));
  } finally { busy = false; btn.disabled = false; btn.textContent = "Baixar meus dados"; }
});

$("stDelete").addEventListener("click", () => {
  if (!$("stDelBox").hidden) return resetDelete();
  $("stDelBox").hidden = false; $("stDelete").setAttribute("aria-expanded", "true");
  $("stDelIn").focus();
});
$("stDelCancel").addEventListener("click", () => { resetDelete(); $("stDelete").focus(); });
$("stDelIn").addEventListener("input", () => { $("stDelGo").disabled = $("stDelIn").value.trim().toUpperCase() !== CONFIRMA; });
$("stDelIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (!$("stDelGo").disabled) $("stDelGo").click(); } });

$("stDelGo").addEventListener("click", async () => {
  if (busy || $("stDelIn").value.trim().toUpperCase() !== CONFIRMA) return;
  const btn = $("stDelGo");
  busy = true; btn.disabled = true; btn.textContent = "Excluindo…";
  try {
    await api("/api/me", { method: "DELETE", body: { confirmacao: CONFIRMA } });
  } catch (err) {
    busy = false; btn.disabled = false; btn.textContent = "Excluir para sempre";
    toast("Não consegui excluir agora: " + (err?.problem?.detail || "confira a conexão e tente de novo."));
    return;
  }
  // a conta já não existe: sai deste aparelho e mostra o aviso no login
  try { sessionStorage.setItem(EXCLUIDA, "1"); } catch (e) {}
  busy = false;
  if (dlg.open) dlg.close();
  await logout();
  showDeletedMsg();
});

// também chamado no começo do app, para o caso de o Sair ter precisado recarregar a página
export function showDeletedMsg() {
  let flag = null;
  try { flag = sessionStorage.getItem(EXCLUIDA); sessionStorage.removeItem(EXCLUIDA); } catch (e) {}
  if (flag) authMsg("Sua conta foi excluída, com todos os seus dados e fotos.", "ok");
}
