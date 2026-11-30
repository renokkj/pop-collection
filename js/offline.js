// Sem internet: guarda no aparelho a última cópia da coleção e do perfil, mostra o aviso
// e desliga o que grava. O service worker (sw.js) guarda os arquivos do site e as fotos.
import { notice } from "./base.js";
import { estado } from "./estado.js";

const CHAVE = "pc-offline-"; // + id da conta
const ULTIMA = "pc-offline-ultima"; // a última conta que entrou neste aparelho (id e e-mail)
const FOTOS = "pc-fotos"; // o mesmo nome do sw.js

export const semInternet = (err) => !navigator.onLine || err instanceof TypeError;

// guarda a cópia depois de cada carregamento que deu certo
export function guardarCopia(col) {
  if (!estado.user) return;
  const meu = estado.user.id + "/";
  const fotos = [...estado.photoUrls].filter(([path, url]) => path.startsWith(meu) && /^https?:/.test(url));
  try {
    localStorage.setItem(CHAVE + estado.user.id, JSON.stringify({ em: Date.now(), col, perfil: estado.profile, fotos }));
    localStorage.setItem(ULTIMA, JSON.stringify({ id: estado.user.id, email: estado.user.email || "" }));
  } catch (e) {} // aparelho sem espaço: só não guarda
}

export function lerCopia(id) {
  try { return JSON.parse(localStorage.getItem(CHAVE + id) || "null"); } catch (e) { return null; }
}

// sem internet e com o login vencido, abre com a última conta deste aparelho (só para ler)
export function ultimaConta() {
  try {
    const u = JSON.parse(localStorage.getItem(ULTIMA) || "null");
    return u && lerCopia(u.id) ? u : null;
  } catch (e) { return null; }
}

// liga o modo sem internet com a cópia: o aviso diz de quando ela é
export function entrarSemInternet(copia) {
  estado.offline = copia.em;
  copia.fotos?.forEach(([path, url]) => { if (!estado.photoUrls.has(path)) estado.photoUrls.set(path, url); });
  const d = new Date(copia.em);
  const quando = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " às " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  notice(`Sem internet: mostrando a cópia de ${quando}. Registrar e editar voltam quando a conexão voltar.`);
  document.body.classList.add("is-offline");
}

export function sairSemInternet() {
  if (!estado.offline) return false;
  estado.offline = null;
  document.body.classList.remove("is-offline");
  notice("");
  return true;
}

// ao sair ou excluir a conta: apaga a cópia e as fotos guardadas neste aparelho
export async function apagarCopias() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(CHAVE)).forEach((k) => localStorage.removeItem(k));
  } catch (e) {}
  try { if (window.caches) await caches.delete(FOTOS); } catch (e) {}
}

export function registrarServiceWorker() {
  if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
  const registrar = () => navigator.serviceWorker.register("sw.js").catch(() => {});
  // o app.js carrega depois da página; se o "load" já passou, registra na hora
  if (document.readyState === "complete") registrar(); else window.addEventListener("load", registrar);
}
