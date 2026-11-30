// Conversa com a API Java (backend/). O Supabase fica só com o login e com o envio do arquivo das fotos.
import { cfg } from "./base.js";

export const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

// ---------- API Java (backend/) ----------
// Tudo passa pela API Java (backend/). O Supabase fica só com o login e com o envio do arquivo de cada foto.
const API = String(cfg.API_URL || "").replace(/\/+$/, "");
// raw: true devolve o arquivo da resposta (ex.: a planilha CSV) como Blob, em vez de JSON.
// Blob e não texto: res.text() tiraria a marca BOM do começo, e o Excel abriria os acentos errados.
export async function api(path, { method = "GET", body, raw = false } = {}) {
  const { data } = await sb.auth.getSession();
  const token = data.session && data.session.access_token;
  if (!API || !token) throw new Error("sem API");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 90000); // no plano grátis, a API pode estar "acordando"
  try {
    const headers = { Authorization: "Bearer " + token };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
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
