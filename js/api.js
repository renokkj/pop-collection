// Conversa com a API Java (backend/). O Supabase fica só com o login e com o envio do arquivo das fotos.
import { cfg } from "./base.js";
import { estado } from "./estado.js";

export const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

// ---------- API Java (backend/) ----------
// Tudo passa pela API Java (backend/). O Supabase fica só com o login e com o envio do arquivo de cada foto.
const API = String(cfg.API_URL || "").replace(/\/+$/, "");
// raw: true devolve o arquivo da resposta (ex.: a planilha CSV) como Blob, em vez de JSON.
// Blob e não texto: res.text() tiraria a marca BOM do começo, e o Excel abriria os acentos errados.
const SEM_INTERNET = "Sem internet. Tente de novo quando a conexão voltar.";
function semRede() {
  const err = new Error("sem internet");
  err.offline = true; err.problem = { detail: SEM_INTERNET };
  return err;
}
export async function api(path, { method = "GET", body, raw = false } = {}) {
  // sem internet, nada é gravado (para nada se perder no meio do caminho)
  if (method !== "GET" && (estado.offline || !navigator.onLine)) throw semRede();
  const { data } = await sb.auth.getSession();
  const token = data.session && data.session.access_token;
  if (!API || !token) throw new Error("sem API");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 90000); // no plano grátis, a API pode estar "acordando"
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
  const timer = setTimeout(() => ctl.abort(), 90000); // a API pode estar "acordando"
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
