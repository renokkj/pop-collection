// Conversa com a API Java (backend/). O Supabase fica só com o login e com o envio do arquivo das fotos.
import { cfg } from "./base.js";
import { estado } from "./estado.js";
import { demoApi } from "./demo.js";

export const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

// ---------- API Java (backend/) ----------
// Tudo passa pela API Java (backend/). O Supabase fica só com o login e com o envio do arquivo de cada foto.
const API = String(cfg.API_URL || "").replace(/\/+$/, "");
// raw: true devolve o arquivo da resposta (ex.: a planilha CSV) como Blob, em vez de JSON.
// Blob e não texto: res.text() tiraria a marca BOM do começo, e o Excel abriria os acentos errados.
const SEM_INTERNET = "Sem internet. Tente de novo quando a conexão voltar.";
// No plano grátis do Render, a API dorme sem uso e leva de 2 a 3 minutos para acordar. Um agendamento
// no Supabase a mantém acordada; se mesmo assim ela estiver dormindo, o site espera até 3min20.
const ESPERA = 200000;
// Chama a API assim que a página abre (até na tela de entrar), para ela já ir acordando.
// "no-cors": só importa que o pedido chegue; a resposta não é lida.
export function acordarApi() {
  if (API && navigator.onLine) fetch(API + "/actuator/health", { mode: "no-cors", cache: "no-store" }).catch(() => {});
}
function semRede() {
  const err = new Error("sem internet");
  err.offline = true; err.problem = { detail: SEM_INTERNET };
  return err;
}
export async function api(path, { method = "GET", body, raw = false } = {}) {
  // modo demonstração: a coleção de exemplo, só nesta aba (js/demo.js)
  if (estado.demo) return demoApi(path, { method, body, raw });
  // sem internet, nada é gravado (para nada se perder no meio do caminho)
  if (method !== "GET" && (estado.offline || !navigator.onLine)) throw semRede();
  const { data } = await sb.auth.getSession();
  const token = data.session && data.session.access_token;
  if (!API || !token) throw new Error("sem API");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ESPERA);
  try {
    const headers = { Authorization: "Bearer " + token };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    let res;
    try {
      res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
    } catch (e) {
      if (!navigator.onLine) throw semRede();
      throw e;
    }
    if (!res.ok) {
      const err = new Error("API respondeu " + res.status);
      err.status = res.status;
      try { err.problem = await res.json(); } catch (e) {}
      // login em duas etapas ligado (talvez em outro aparelho) e esta sessão ainda sem o código: o site pede o código
      if (res.status === 403 && err.problem && err.problem.codigo === "2fa-pendente") window.dispatchEvent(new Event("pop:2fa-pendente"));
      throw err;
    }
    if (res.status === 204) return null;
    return raw ? await res.blob() : await res.json();
  } finally { clearTimeout(timer); }
}

// Rotas da API sem login (/api/publico/...): entrar pelo @usuário e conferir o @usuário no cadastro.
// Erro vira exceção com status e a mensagem da API (problem.detail), como no api().
export async function apiPublica(path, { method = "GET", body } = {}) {
  if (!API) throw new Error("sem API");
  if (!navigator.onLine) throw semRede();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ESPERA);
  try {
    const headers = body !== undefined ? { "Content-Type": "application/json" } : {};
    const res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
    if (!res.ok) {
      const err = new Error("API respondeu " + res.status);
      err.status = res.status;
      try { err.problem = await res.json(); } catch (e) {}
      throw err;
    }
    return await res.json();
  } finally { clearTimeout(timer); }
}

// Confere a senha da conta sem mexer na sessão deste aparelho: entra de novo numa sessão à parte,
// que é encerrada na hora. (Entrar pelo supabase-js trocaria a sessão, e quem tem o login em duas
// etapas perderia o código já digitado.) Devolve false se a senha não confere.
export async function conferirSenha(email, password) {
  const base = String(cfg.SUPABASE_URL).replace(/\/+$/, "") + "/auth/v1";
  const apikey = cfg.SUPABASE_ANON_KEY;
  const res = await fetch(base + "/token?grant_type=password", {
    method: "POST", headers: { apikey, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
  });
  const corpo = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (corpo.error_code === "invalid_credentials" || corpo.msg === "Invalid login credentials") return false;
    const err = new Error(corpo.msg || corpo.error_description || "API respondeu " + res.status);
    err.status = res.status; err.code = corpo.error_code;
    throw err;
  }
  fetch(base + "/logout?scope=local", { method: "POST", headers: { apikey, Authorization: "Bearer " + corpo.access_token } }).catch(() => {});
  return true;
}
