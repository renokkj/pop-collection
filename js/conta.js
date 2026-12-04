// Configurações (no Perfil): a conta, sair, trocar a senha, baixar os próprios dados numa planilha e excluir a conta.
import { $, toast } from "./base.js";
import { api, sb } from "./api.js";
import { estado } from "./estado.js";
import { SENHA_FRACA, authMsg, logout, ptError, senhaForte } from "./login.js";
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
  resetDelete(); resetPass();
  if (!dlg.open) dlg.showModal();
}
const closeSettings = () => { if (!busy && dlg.open) dlg.close(); };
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
  try {
    const conferida = await sb.auth.signInWithPassword({ email, password: atual });
    if (conferida.error) {
      if (conferida.error.message === "Invalid login credentials") { authMsg("A senha atual não confere.", "err", "stPassMsg"); $("stPassOld").focus(); return; }
      throw conferida.error;
    }
    const { error } = await sb.auth.updateUser({ password: nova });
    if (error) throw error;
    resetPass();
    toast("Senha trocada.");
  } catch (err) {
    authMsg(ptError(err), "err", "stPassMsg");
  } finally { busy = false; btn.disabled = false; btn.textContent = "Salvar nova senha"; }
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
