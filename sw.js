// Service worker do Pop Collection: deixa o app abrir sem internet.
// - Arquivos do site (HTML, CSS, JS, ícones) e o supabase-js: busca na rede primeiro, para sempre
//   pegar a versão nova; sem internet, usa a última cópia guardada.
// - Fontes do Google: usa a cópia guardada e atualiza por trás.
// - Fotos dos cards: cada caminho de foto é único e nunca muda, então a foto já vista vem da cópia
//   guardada (mesmo com o link vencido). Ao sair da conta, o site apaga essas fotos.
// Os dados (cards, perfil) não passam por aqui: o próprio site guarda a última cópia (js/offline.js).
const SITE = "pc-site-v2";
const FONTES = "pc-fontes-v1";
const FOTOS = "pc-fotos"; // o mesmo nome em js/offline.js
const MAX_FOTOS = 1500;
const CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@";

self.addEventListener("install", (e) => {
  // o mínimo para abrir sem internet; o resto entra na primeira visita
  e.waitUntil(caches.open(SITE).then((c) => c.addAll(["./", "manifest.webmanifest", "icons/icon-192.png", "icons/logo.svg"])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const manter = [SITE, FONTES, FOTOS];
    for (const nome of await caches.keys()) if (!manter.includes(nome)) await caches.delete(nome);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin || url.href.startsWith(CDN)) return e.respondWith(redePrimeiro(req));
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") return e.respondWith(guardadaPrimeiro(req, FONTES, true));
  if (/\/storage\/v1\/object\/sign\/photocards\//.test(url.pathname)) return e.respondWith(foto(req, url));
  // o resto (API, login) vai direto para a rede
});

// rede primeiro; sem internet, a última cópia (os ?v= do index.html não importam para achar a cópia)
async function redePrimeiro(req) {
  const cache = await caches.open(SITE);
  try {
    // "no-cache": sempre confere com o servidor, para não ficar com um módulo antigo do cache do navegador
    // (os import dos js/ não têm ?v=, então só o main.js trocava de versão)
    const res = await fetch(req.mode === "navigate" ? req : new Request(req, { cache: "no-cache" }));
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const salvo = (await cache.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? await cache.match("./") : null);
    if (salvo) return salvo;
    throw err;
  }
}

async function guardadaPrimeiro(req, nome, atualizar) {
  const cache = await caches.open(nome);
  const salvo = await cache.match(req);
  const daRede = fetch(req).then((res) => { if (res.ok || res.type === "opaque") cache.put(req, res.clone()); return res; });
  if (salvo) { if (atualizar) daRede.catch(() => {}); return salvo; }
  return daRede;
}

// a foto é guardada pelo caminho, sem o token do link (que muda e vence)
async function foto(req, url) {
  const cache = await caches.open(FOTOS);
  const chave = url.origin + url.pathname;
  const salvo = await cache.match(chave);
  if (salvo) return salvo;
  // pede com CORS (o Storage permite), e não "no-cors" como a <img>: resposta opaca não diz se deu
  // certo e ocupa muito mais espaço no aparelho
  let res;
  try { res = await fetch(req.url, { mode: "cors", credentials: "omit" }); }
  catch (err) { return fetch(req); } // se o CORS falhar, a foto aparece do jeito de sempre, só não fica guardada
  if (res.ok) {
    await cache.put(chave, res.clone());
    const chaves = await cache.keys();
    for (const velha of chaves.slice(0, Math.max(0, chaves.length - MAX_FOTOS))) await cache.delete(velha);
  }
  return res;
}
