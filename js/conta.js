// Seus dados (na janela Editar perfil): baixar tudo numa planilha e excluir a conta.
import { $, toast } from "./base.js";
import { api } from "./api.js";
import { authMsg, logout } from "./login.js";
import { today } from "./telas.js";

const CONFIRMA = "EXCLUIR";
const EXCLUIDA = "pop-conta-excluida";
let busy = false;

// volta ao começo toda vez que a janela abre
export function resetDataBox() {
  $("peDelBox").hidden = true; $("peDelete").setAttribute("aria-expanded", "false");
  $("peDelIn").value = ""; $("peDelGo").disabled = true;
}
export const deletingAccount = () => busy;

$("peExport").addEventListener("click", async () => {
  if (busy) return;
  const btn = $("peExport");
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

$("peDelete").addEventListener("click", () => {
  const open = $("peDelBox").hidden;
  if (!open) return resetDataBox();
  $("peDelBox").hidden = false; $("peDelete").setAttribute("aria-expanded", "true");
  $("peDelIn").focus();
});
$("peDelCancel").addEventListener("click", () => { resetDataBox(); $("peDelete").focus(); });
$("peDelIn").addEventListener("input", () => { $("peDelGo").disabled = $("peDelIn").value.trim().toUpperCase() !== CONFIRMA; });
$("peDelIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (!$("peDelGo").disabled) $("peDelGo").click(); } });

$("peDelGo").addEventListener("click", async () => {
  if (busy || $("peDelIn").value.trim().toUpperCase() !== CONFIRMA) return;
  const btn = $("peDelGo");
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
  const dlg = $("profileDialog"); if (dlg.open) dlg.close();
  busy = false;
  await logout();
  showDeletedMsg();
});

// também chamado no começo do app, para o caso de o Sair ter precisado recarregar a página
export function showDeletedMsg() {
  let flag = null;
  try { flag = sessionStorage.getItem(EXCLUIDA); sessionStorage.removeItem(EXCLUIDA); } catch (e) {}
  if (flag) authMsg("Sua conta foi excluída, com todos os seus dados e fotos.", "ok");
}
