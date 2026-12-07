// Servidores dos testes do site:
//  - o site em http://127.0.0.1:5500 (os arquivos do repositório, com um config.js que aponta para cá);
//  - um Supabase de mentira em http://127.0.0.1:54321, só com o que o site e a API usam:
//    login e cadastro (tokens assinados com o mesmo segredo que a API confere) e o Storage das fotos (em memória).
// A API Java e o PostgreSQL são os de verdade. Cada conta nova entra em auth.users pelo psql (variáveis PG*).
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { confere, novaChave } from "./totp.mjs";

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));
const SITE_PORTA = 5500, SUPABASE_PORTA = 54321;
const SUPABASE_URL = `http://127.0.0.1:${SUPABASE_PORTA}`;
const API_URL = process.env.API_URL || "http://127.0.0.1:8080";
const SEGREDO = process.env.SUPABASE_JWT_SECRET || "segredo-dos-testes-do-site-com-32-letras";
const CHAVE_SECRETA = process.env.SUPABASE_SECRET_KEY || "chave-secreta-dos-testes";
// banco dos testes (o mesmo do workflow); dá para trocar pelas variáveis PG* de sempre
const PG = { PGHOST: "127.0.0.1", PGPORT: "5432", PGUSER: "postgres", PGPASSWORD: "postgres", PGDATABASE: "pop", ...process.env };

// ---------- site ----------
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const CONFIG = `window.PHOTOCARDS_CONFIG = { SUPABASE_URL: "${SUPABASE_URL}", SUPABASE_ANON_KEY: "chave-anon-de-teste", API_URL: "${API_URL}" };\n`;

const INDEX = join(RAIZ, "index.html");
// a Content-Security-Policy do index.html libera a API e o Supabase de verdade; aqui eles são os locais
const comEnderecosLocais = (html) => html
  .replaceAll("https://pop-collection-api.onrender.com", API_URL)
  .replaceAll("wss://giimoieqyosmklpdhhfn.supabase.co", SUPABASE_URL.replace("http", "ws"))
  .replaceAll("https://giimoieqyosmklpdhhfn.supabase.co", SUPABASE_URL);

createServer(async (req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (caminho === "/config.js") return enviar(res, 200, CONFIG, "text/javascript");
  const arquivo = normalize(join(RAIZ, caminho === "/" ? "index.html" : caminho));
  if (!arquivo.startsWith(RAIZ) || arquivo.includes("node_modules")) return enviar(res, 404, "");
  try {
    if (arquivo === INDEX) return enviar(res, 200, comEnderecosLocais(await readFile(arquivo, "utf8")), "text/html");
    enviar(res, 200, await readFile(arquivo), TIPOS[extname(arquivo)] || "application/octet-stream");
  } catch {
    enviar(res, 404, "não achei");
  }
}).listen(SITE_PORTA, "127.0.0.1");

// ---------- Supabase de mentira ----------
const contas = new Map(); // e-mail -> { id, email, senha, fatores: [{ id, chave, status }] }
const fotos = new Map(); // caminho -> { corpo, tipo }

const b64 = (x) => Buffer.from(x).toString("base64url");
// aal: "aal1" só com a senha, "aal2" depois do código do app autenticador (login em duas etapas)
function token(conta, aal) {
  const agora = Math.floor(Date.now() / 1000);
  const corpo = { iss: `${SUPABASE_URL}/auth/v1`, aud: "authenticated", role: "authenticated", sub: conta.id, email: conta.email, aal, iat: agora, exp: agora + 3600 };
  const base = b64(JSON.stringify({ alg: "HS256", typ: "JWT" })) + "." + b64(JSON.stringify(corpo));
  return base + "." + createHmac("sha256", SEGREDO).update(base).digest("base64url");
}
const fatorPublico = (f) => ({ id: f.id, friendly_name: f.nome, factor_type: "totp", status: f.status, created_at: f.criado, updated_at: f.criado });
const usuario = (c) => ({ id: c.id, aud: "authenticated", role: "authenticated", email: c.email, email_confirmed_at: new Date().toISOString(), app_metadata: { provider: "email" }, user_metadata: c.meta || {}, factors: (c.fatores || []).map(fatorPublico), created_at: new Date().toISOString() });
// o refresh_token guarda o aal, como o Supabase (a sessão continua aal2 depois de renovada)
const sessao = (c, aal = "aal1") => ({ access_token: token(c, aal), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `atualizar-${aal}-${c.email}`, user: usuario(c) });
const psql = (comando) => execFileSync("psql", ["-v", "ON_ERROR_STOP=1", "-q", "-c", comando], { env: PG });
const assinatura = (caminho) => createHmac("sha256", SEGREDO).update(caminho).digest("hex").slice(0, 24);

/** Cria a conta (e a linha em auth.users, como o Supabase faz). Usado pelo cadastro e pelos testes. */
export function criarConta(email, senha) {
  if (contas.has(email)) return null;
  const conta = { id: randomUUID(), email, senha };
  execFileSync("psql", ["-v", "ON_ERROR_STOP=1", "-q", "-c", `insert into auth.users (id, email) values ('${conta.id}', '${email.replace(/'/g, "''")}')`], { env: PG });
  contas.set(email, conta);
  return conta;
}

createServer(async (req, res) => {
  try {
    await supabase(req, res);
  } catch (e) {
    console.error(e);
    // o erro completo fica no terminal; quem chamou só fica sabendo que deu erro
    console.error(e);
    enviar(res, 500, { error: "erro interno do Supabase de mentira" });
  }
}).listen(SUPABASE_PORTA, "127.0.0.1");

async function supabase(req, res) {
  const url = new URL(req.url, SUPABASE_URL);
  if (req.method === "OPTIONS") return enviar(res, 204, "");
  const corpo = await lerCorpo(req);
  const json = () => { try { return JSON.parse(corpo.toString() || "{}"); } catch { return {}; } };
  const p = url.pathname;
  let m;

  // usado pelos testes para criar contas sem passar pela tela de cadastro
  if (req.method === "POST" && p === "/testes/contas") {
    const { email, senha } = json();
    const conta = criarConta(email, senha);
    return conta ? enviar(res, 201, { id: conta.id }) : enviar(res, 409, { erro: "já existe" });
  }

  // ---- Auth ----
  if (req.method === "POST" && p === "/auth/v1/signup") {
    const { email, password, data } = json();
    // a regra do projeto no Supabase: 8 caracteres, com letras e números
    if (!password || password.length < 8 || !/\p{L}/u.test(password) || !/\d/.test(password))
      return erroAuth(res, 422, "Password should be at least 8 characters.", "weak_password");
    const conta = criarConta(email, password);
    if (!conta) return erroAuth(res, 422, "User already registered", "user_already_exists");
    conta.meta = data || {};
    return enviar(res, 200, sessao(conta)); // conta já confirmada, como com "Confirm email" desligado
  }
  if (req.method === "POST" && p === "/auth/v1/token") {
    const tipo = url.searchParams.get("grant_type");
    const dados = json();
    const renovar = String(dados.refresh_token || "").match(/^atualizar-(aal[12])-(.+)$/);
    const conta = tipo === "password" ? contas.get(dados.email)
      : tipo === "refresh_token" && renovar ? contas.get(renovar[2]) : null;
    if (!conta || (tipo === "password" && conta.senha !== dados.password)) return erroAuth(res, 400, "Invalid login credentials", "invalid_credentials");
    return enviar(res, 200, sessao(conta, renovar ? renovar[1] : "aal1"));
  }
  // ---- login em duas etapas (MFA TOTP) ----
  if (p.startsWith("/auth/v1/factors")) {
    const quem = doToken(req);
    const conta = quem && contas.get(quem.email);
    if (!conta) return erroAuth(res, 401, "invalid JWT", "bad_jwt");
    conta.fatores ||= [];
    if (req.method === "POST" && p === "/auth/v1/factors") {
      const { friendly_name } = json();
      const fator = { id: randomUUID(), nome: friendly_name, chave: novaChave(), status: "unverified", criado: new Date().toISOString() };
      conta.fatores.push(fator);
      psql(`insert into auth.mfa_factors (id, user_id, status) values ('${fator.id}', '${conta.id}', 'unverified')`);
      const uri = `otpauth://totp/Pop%20Collection:${encodeURIComponent(conta.email)}?secret=${fator.chave}&issuer=Pop%20Collection`;
      // um "QR code" de mentira (o de verdade o Supabase desenha); o teste usa a chave em texto
      const qr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#fff"/><path d="M0 0h3v3H0zM5 0h3v3H5zM0 5h3v3H0zM4 4h1v1H4zM6 5h2v1H6zM5 7h1v1H5z"/></svg>`;
      return enviar(res, 200, { id: fator.id, type: "totp", friendly_name, totp: { qr_code: qr, secret: fator.chave, uri } });
    }
    const m2 = p.match(/^\/auth\/v1\/factors\/([0-9a-f-]{36})(\/challenge|\/verify)?$/);
    const fator = m2 && conta.fatores.find((f) => f.id === m2[1]);
    if (!fator) return erroAuth(res, 404, "Factor not found", "mfa_factor_not_found");
    if (req.method === "POST" && m2[2] === "/challenge") {
      const desafio = randomUUID();
      fator.desafio = desafio;
      return enviar(res, 200, { id: desafio, type: "totp", expires_at: Math.floor(Date.now() / 1000) + 300 });
    }
    if (req.method === "POST" && m2[2] === "/verify") {
      const { challenge_id, code } = json();
      if (!challenge_id || challenge_id !== fator.desafio) return erroAuth(res, 422, "Challenge not found", "mfa_challenge_expired");
      fator.desafio = null;
      if (!confere(fator.chave, String(code))) return erroAuth(res, 422, "Invalid TOTP code entered", "mfa_verification_failed");
      if (fator.status !== "verified") {
        fator.status = "verified";
        psql(`update auth.mfa_factors set status = 'verified' where id = '${fator.id}'`);
      }
      return enviar(res, 200, sessao(conta, "aal2"));
    }
    if (req.method === "DELETE" && !m2[2]) {
      // como o Supabase: tirar um app já confirmado só com uma sessão que já passou pelo código
      if (fator.status === "verified" && quem.aal !== "aal2") return erroAuth(res, 403, "AAL2 required", "insufficient_aal");
      conta.fatores = conta.fatores.filter((f) => f !== fator);
      psql(`delete from auth.mfa_factors where id = '${fator.id}'`);
      return enviar(res, 200, { id: fator.id });
    }
  }
  if (p === "/auth/v1/user") {
    const email = emailDoToken(req);
    if (!email || !contas.has(email)) return erroAuth(res, 401, "invalid JWT", "bad_jwt");
    const conta = contas.get(email);
    // trocar a senha (Configurações → Trocar senha), com a mesma regra do cadastro
    if (req.method === "PUT") {
      const { password } = json();
      if (password !== undefined) {
        if (!password || password.length < 8 || !/\p{L}/u.test(password) || !/\d/.test(password))
          return erroAuth(res, 422, "Password should be at least 8 characters.", "weak_password");
        conta.senha = password;
      }
    }
    return enviar(res, 200, usuario(conta));
  }
  if (p === "/auth/v1/logout") return enviar(res, 204, "");
  // e-mail da conta (a API chama com a chave secreta, para o login pelo @usuário)
  if (req.method === "GET" && (m = p.match(/^\/auth\/v1\/admin\/users\/([0-9a-f-]{36})$/))) {
    if (req.headers.apikey !== CHAVE_SECRETA) return erroAuth(res, 401, "invalid api key", "no_authorization");
    const conta = [...contas.values()].find((c) => c.id === m[1]);
    return conta ? enviar(res, 200, usuario(conta)) : erroAuth(res, 404, "User not found", "user_not_found");
  }
  // exclusão de conta (a API chama com a chave secreta): apaga a linha de auth.users, e o banco apaga o resto
  if (req.method === "DELETE" && (m = p.match(/^\/auth\/v1\/admin\/users\/([0-9a-f-]{36})$/))) {
    if (req.headers.apikey !== CHAVE_SECRETA) return erroAuth(res, 401, "invalid api key", "no_authorization");
    const conta = [...contas.values()].find((c) => c.id === m[1]);
    if (!conta) return erroAuth(res, 404, "User not found", "user_not_found");
    execFileSync("psql", ["-v", "ON_ERROR_STOP=1", "-q", "-c", `delete from auth.users where id = '${conta.id}'`], { env: PG });
    contas.delete(conta.email);
    return enviar(res, 200, {});
  }

  // ---- Storage (bucket photocards) ----
  if ((m = p.match(/^\/storage\/v1\/object\/upload\/sign\/photocards\/(.+)$/))) {
    const caminho = decodeURIComponent(m[1]);
    if (req.method === "POST") return enviar(res, 200, { url: `/object/upload/sign/photocards/${caminho}?token=${assinatura(caminho)}` });
    if (req.method === "PUT") {
      if (url.searchParams.get("token") !== assinatura(caminho)) return enviar(res, 400, { error: "token inválido" });
      fotos.set(caminho, arquivoEnviado(req.headers["content-type"] || "", corpo));
      return enviar(res, 200, { Key: "photocards/" + caminho });
    }
  }
  if (req.method === "POST" && p === "/storage/v1/object/sign/photocards") {
    const { paths = [] } = json();
    return enviar(res, 200, paths.map((caminho) => fotos.has(caminho)
      ? { path: caminho, signedURL: `/object/sign/photocards/${caminho}?token=${assinatura(caminho)}`, error: null }
      : { path: caminho, signedURL: null, error: "Object not found" }));
  }
  if (req.method === "GET" && (m = p.match(/^\/storage\/v1\/object\/sign\/photocards\/(.+)$/))) {
    const foto = fotos.get(decodeURIComponent(m[1]));
    return foto ? enviar(res, 200, foto.corpo, foto.tipo) : enviar(res, 404, "");
  }
  // lista os arquivos de uma pasta (só aquele nível; as subpastas voltam sem id)
  if (req.method === "POST" && p === "/storage/v1/object/list/photocards") {
    const { prefix = "" } = json();
    const itens = new Map();
    for (const caminho of fotos.keys()) {
      if (!caminho.startsWith(prefix)) continue;
      const resto = caminho.slice(prefix.length), barra = resto.indexOf("/");
      itens.set(barra === -1 ? resto : resto.slice(0, barra), barra === -1 ? caminho : null);
    }
    return enviar(res, 200, [...itens].map(([name, id]) => ({ name, id })));
  }
  if (req.method === "DELETE" && p === "/storage/v1/object/photocards") {
    const { prefixes = [] } = json();
    prefixes.forEach((caminho) => fotos.delete(caminho));
    return enviar(res, 200, []);
  }
  enviar(res, 404, { error: "o Supabase de mentira não tem " + req.method + " " + p });
}

console.log(`Site em http://127.0.0.1:${SITE_PORTA} e Supabase de mentira em ${SUPABASE_URL}`);

// ---------- ajudantes ----------
function enviar(res, status, corpo, tipo) {
  const texto = typeof corpo === "string" || Buffer.isBuffer(corpo);
  res.writeHead(status, {
    "Content-Type": tipo || (texto ? "text/plain; charset=utf-8" : "application/json"),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Cache-Control": "no-store",
  });
  res.end(texto ? corpo : JSON.stringify(corpo));
}
function erroAuth(res, status, msg, code) {
  enviar(res, status, { code: status, error_code: code, msg });
}
function lerCorpo(req) {
  return new Promise((ok) => { const partes = []; req.on("data", (x) => partes.push(x)); req.on("end", () => ok(Buffer.concat(partes))); });
}
// o supabase-js manda o arquivo num formulário (multipart/form-data) junto com o cacheControl
function arquivoEnviado(tipo, corpo) {
  const m = tipo.match(/boundary=(?:"([^"]+)"|([^;]+))/);
  if (!m) return { corpo, tipo: tipo || "image/jpeg" };
  const limite = Buffer.from("--" + (m[1] || m[2]));
  let i = corpo.indexOf(limite);
  while (i !== -1) {
    const fim = corpo.indexOf(limite, i + limite.length);
    if (fim === -1) break;
    const parte = corpo.subarray(i + limite.length + 2, fim - 2); // tira o \r\n do começo e do fim
    const sep = parte.indexOf("\r\n\r\n");
    const cabecalho = parte.subarray(0, sep).toString();
    const tipoParte = cabecalho.match(/content-type:\s*([^\r\n]+)/i);
    if (tipoParte) return { corpo: parte.subarray(sep + 4), tipo: tipoParte[1].trim() };
    i = fim;
  }
  return { corpo, tipo: "application/octet-stream" };
}
// o conteúdo do token, só se a assinatura conferir (como o Supabase de verdade)
function doToken(req) {
  try {
    const [cabecalho, corpo, assinado] = String(req.headers.authorization || "").replace(/^Bearer /, "").split(".");
    const esperado = createHmac("sha256", SEGREDO).update(cabecalho + "." + corpo).digest();
    const recebido = Buffer.from(assinado || "", "base64url");
    if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) return null;
    return JSON.parse(Buffer.from(corpo, "base64url"));
  } catch {
    return null;
  }
}
function emailDoToken(req) {
  return doToken(req)?.email || null;
}
