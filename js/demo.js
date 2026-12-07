// Modo demonstração: o app inteiro com a coleção de exemplo da Luna, sem conta e sem servidor.
// As respostas da API ficam em demo/dados.json (tiradas da API de verdade) e as fotos são desenhos em demo/fotos/.
// Tudo o que a pessoa faz fica só na memória desta aba: dá para registrar, mover e apagar à vontade,
// nada vai para a internet, e recarregar a página volta tudo ao começo.
import { estado } from "./estado.js";
import { resumoFinanceiro } from "./demo-financeiro.js";

let dados = null; // as respostas guardadas
let db = null; // o que muda durante a demonstração

const DONA = "demo-luna";
const DINHEIRO = ["price", "shipping", "shipping_to_gom", "import_tax"];
const copia = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const agora = () => new Date().toISOString();
const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : "demo-" + Date.now().toString(36) + Math.random().toString(36).slice(2));

function erro(status, detalhe) {
  const e = new Error("demonstração: " + status);
  e.status = status; e.problem = { detail: detalhe };
  return e;
}
const SO_NA_CONTA = "Na demonstração isso fica desligado. Crie a sua conta para usar.";

/** Carrega os dados de exemplo e liga a demonstração. Devolve a "conta" de exemplo. */
export async function abrirDemo() {
  const r = await fetch("demo/dados.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("sem dados da demonstração");
  dados = await r.json();
  const col = copia(dados["/api/colecao"]);
  db = {
    cards: col.cards, grupos: col.grupos, pastas: col.pastas, arquivado: col.arquivado,
    perfil: copia(dados["/api/perfil"]),
    avisos: copia(dados["/api/avisos"]),
    sigo: new Set((dados[`/api/perfis/${DONA}/seguindo`] || []).map((p) => p.id)),
  };
  estado.demo = true;
  return copia(dados.usuario);
}

// os dados de um card ou grupo, do jeito que a API grava (números com 2 casas)
function limpar(campos) {
  const c = { ...campos };
  for (const k of DINHEIRO) if (k in c) c[k] = Math.round((Number(String(c[k] ?? "").replace(",", ".")) || 0) * 100) / 100;
  delete c.id; delete c.user_id; delete c.created_at;
  return c;
}
const MODELO_CARD = {
  name: "", seller: null, artist: null, kind: "compra", price: 0, shipping: 0, shipping_to_gom: 0, import_tax: 0,
  paid_price: false, paid_shipping: false, paid_shipping_to_gom: false, paid_tax: false, purchase_type: "individual",
  origin: "nacional", arrived: false, arrived_at: null, gift: false, group_id: null, folder_id: null, image_path: null,
  in_binder: true, purchased_on: null, expected_on: null, wished_at: null,
};
const MODELO_GRUPO = {
  name: "", purchase_type: "individual", origin: "nacional", shipping: 0, shipping_to_gom: 0, import_tax: 0,
  paid_shipping: false, paid_shipping_to_gom: false, paid_tax: false,
};
const novoCard = (campos) => ({ id: novoId(), user_id: DONA, ...MODELO_CARD, ...limpar(campos), created_at: agora() });
function achar(lista, id) {
  const x = lista.find((i) => i.id === id);
  if (!x) throw erro(404, "Não encontrei esse item.");
  return x;
}

// quem aparece na pesquisa: as pessoas de exemplo, com "sigo" do jeito que está agora
function pessoas() {
  return Object.keys(dados)
    .filter((k) => /^\/api\/perfis\/[a-z0-9._]+$/.test(k) && !k.includes("demo-"))
    .map((k) => dados[k].perfil)
    .filter((p) => p.id !== DONA)
    .map((p) => ({ id: p.id, username: p.username, display_name: p.display_name, avatar_path: p.avatar_path,
      favorite_groups: p.favorite_groups, i_follow: db.sigo.has(p.id), is_me: false }));
}
const comSigo = (lista) => (lista || []).map((p) => ({ ...p, i_follow: p.id === DONA ? false : db.sigo.has(p.id) }));

function planilha() {
  const col = ["name", "artist", "kind", "seller", "price", "shipping", "purchased_on", "arrived"];
  const linhas = [col.join(";"), ...db.cards.map((c) => col.map((k) => `"${String(c[k] ?? "").replace(/"/g, '""')}"`).join(";"))];
  return new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
}

/** Faz o papel da API (backend/) durante a demonstração. Mesmos caminhos, mesmas respostas. */
export async function demoApi(caminho, { method = "GET", body, raw = false } = {}) {
  const url = new URL(caminho, "https://demo.invalid");
  const p = url.pathname, q = url.searchParams;
  let m;
  // dá um respiro, como uma resposta de verdade
  await new Promise((r) => setTimeout(r, 60));

  // ---- perfil e conta ----
  if (p === "/api/perfil" && method === "GET") return copia(db.perfil);
  if (p === "/api/perfil" && method === "PATCH") {
    for (const k of ["display_name", "favorite_groups", "binder_visibility", "wishlist_visibility", "avatar_path"]) if (k in body) db.perfil[k] = body[k];
    if (body.username && body.username !== db.perfil.username) throw erro(400, "Na demonstração o @usuário não muda.");
    return copia(db.perfil);
  }
  if (p === "/api/perfil/disponivel") return { disponivel: q.get("username") === db.perfil.username };
  if (p === "/api/me/dados.csv") return raw ? planilha() : null;
  if (p === "/api/me" && method === "DELETE") throw erro(403, SO_NA_CONTA);

  // ---- coleção ----
  if (p === "/api/colecao") return copia({ cards: db.cards, grupos: db.grupos, pastas: db.pastas, arquivado: db.arquivado });
  if (p === "/api/financeiro/resumo") return resumoFinanceiro(db.cards, db.grupos, db.arquivado);

  if (p === "/api/cards" && method === "POST") { const c = novoCard(body); db.cards.unshift(c); return copia(c); }
  if (p === "/api/cards/lote" && method === "POST") { const novos = body.map(novoCard); db.cards.unshift(...novos); return copia(novos); }
  if (p === "/api/cards" && method === "PATCH") {
    const mudou = body.ids.map((id) => Object.assign(achar(db.cards, id), limpar(body.alteracao)));
    return copia(mudou);
  }
  if (p === "/api/cards/apagar" && method === "POST") { const fora = new Set(body.ids); db.cards = db.cards.filter((c) => !fora.has(c.id)); return null; }
  if ((m = p.match(/^\/api\/cards\/([^/]+)$/))) {
    if (method === "PATCH") return copia(Object.assign(achar(db.cards, m[1]), limpar(body)));
    if (method === "DELETE") { achar(db.cards, m[1]); db.cards = db.cards.filter((c) => c.id !== m[1]); return null; }
  }

  if (p === "/api/pastas" && method === "POST") {
    const scope = body.scope || "binder";
    const pos = body.position ?? db.pastas.filter((f) => f.scope === scope).length;
    const f = { id: novoId(), user_id: DONA, scope, name: body.name, cover_path: body.cover_path || null, position: pos, created_at: agora() };
    db.pastas.push(f);
    return copia(f);
  }
  if ((m = p.match(/^\/api\/pastas\/([^/]+)$/))) {
    if (method === "PATCH") {
      const f = achar(db.pastas, m[1]);
      for (const k of ["name", "cover_path", "position", "scope"]) if (k in body) f[k] = body[k];
      return copia(f);
    }
    if (method === "DELETE") {
      db.pastas = db.pastas.filter((f) => f.id !== m[1]);
      db.cards.forEach((c) => { if (c.folder_id === m[1]) c.folder_id = null; });
      return null;
    }
  }

  if (p === "/api/grupos" && method === "POST") {
    const g = { id: novoId(), user_id: DONA, ...MODELO_GRUPO, ...limpar(body), created_at: agora() };
    db.grupos.unshift(g);
    return copia(g);
  }
  if ((m = p.match(/^\/api\/grupos\/([^/]+)\/cards$/)) && method === "PUT") {
    achar(db.grupos, m[1]);
    const dentro = new Set(body.ids);
    db.cards.forEach((c) => {
      if (dentro.has(c.id)) c.group_id = m[1];
      else if (c.group_id === m[1]) c.group_id = null;
    });
    return copia(db.cards.filter((c) => c.group_id === m[1]));
  }
  if ((m = p.match(/^\/api\/grupos\/([^/]+)$/))) {
    if (method === "PATCH") return copia(Object.assign(achar(db.grupos, m[1]), limpar(body)));
    if (method === "DELETE") {
      db.grupos = db.grupos.filter((g) => g.id !== m[1]);
      db.cards.forEach((c) => { if (c.group_id === m[1]) c.group_id = null; });
      return null;
    }
  }

  // ---- fotos: os desenhos de exemplo são arquivos do próprio site; as novas ficam só nesta aba ----
  if (p === "/api/fotos/links") return { links: Object.fromEntries(body.paths.filter((x) => x.startsWith("demo/")).map((x) => [x, x])) };
  if (p === "/api/fotos/envio") return { path: `${DONA}/${novoId()}.jpg`, token: "demo" };
  if (p === "/api/fotos" && method === "DELETE") return null;

  // ---- social ----
  if (p === `/api/perfis/${DONA}/seguindo`) return pessoas().filter((x) => db.sigo.has(x.id));
  if ((m = p.match(/^\/api\/perfis\/([^/]+)\/(seguidores|seguindo)$/))) return comSigo(copia(dados[p]));
  if (p === "/api/perfis") {
    const busca = (q.get("busca") || "").trim().replace(/^@/, "").toLowerCase();
    if (busca.length < 2) throw erro(400, "Digite pelo menos 2 letras.");
    const itens = pessoas().filter((x) => x.username.includes(busca) || x.display_name.toLowerCase().includes(busca));
    return { itens, tem_mais: false };
  }
  if ((m = p.match(/^\/api\/perfis\/([^/]+)\/cards$/))) {
    const guardado = dados[`${p}?parte=${q.get("parte")}`];
    if (!guardado || Number(q.get("pagina") || 0) > 0) return { itens: [], tem_mais: false };
    return copia(guardado);
  }
  if ((m = p.match(/^\/api\/perfis\/([^/]+)$/))) {
    const guardado = dados[p];
    if (!guardado) throw erro(404, "Não encontrei esse perfil.");
    const r = copia(guardado);
    if (r.perfil.id !== DONA) r.perfil.i_follow = db.sigo.has(r.perfil.id);
    return r;
  }
  if ((m = p.match(/^\/api\/seguindo\/([^/]+)$/))) {
    if (method === "PUT") db.sigo.add(m[1]); else db.sigo.delete(m[1]);
    db.perfil.following = db.sigo.size;
    return null;
  }
  if (p === "/api/avisos") return copia(db.avisos);
  if (p === "/api/avisos/lidos") { db.avisos.forEach((a) => { a.read_at = a.read_at || agora(); }); return null; }

  throw erro(404, "Isso não existe na demonstração.");
}
