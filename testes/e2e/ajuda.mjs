// Peças comuns dos testes: abrir o site sem internet externa e entrar com uma conta nova.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test as base, expect } from "@playwright/test";

const require = createRequire(import.meta.url);
// a mesma versão do supabase-js que o index.html pede ao CDN (o integrity do index.html confere o arquivo)
export const SUPABASE_JS = readFileSync(require.resolve("@supabase/supabase-js/dist/umd/supabase.js"));
const { version: VERSAO_SUPABASE } = JSON.parse(readFileSync(require.resolve("@supabase/supabase-js/package.json")));
/** Endereço do supabase-js no CDN, na versão do package.json (o index.html tem que pedir a mesma) */
export const SUPABASE_CDN = `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${VERSAO_SUPABASE}/dist/umd/supabase.js`;
const SUPABASE_FALSO = "http://127.0.0.1:54321";
/** Google Fonts (CSS e arquivos): nos testes, as fontes não são baixadas */
export const FONTES = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

/** Prepara uma aba: supabase-js sem CDN, sem fontes externas, e guarda os erros de JavaScript. */
export async function prepararPagina(page) {
  await page.route(SUPABASE_CDN,
    (r) => r.fulfill({ body: SUPABASE_JS, contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" } }));
  await page.route(FONTES, (r) => r.abort());
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  // algo bloqueado pela Content-Security-Policy do index.html também conta como erro
  page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy/i.test(m.text())) erros.push(m.text()); });
  return erros;
}

export const test = base.extend({
  page: async ({ page }, use) => {
    const erros = await prepararPagina(page);
    await use(page);
    expect(erros, "erros de JavaScript na página").toEqual([]);
  },
});
export { expect };

let n = 0;
/** Cria uma conta nova (e-mail e @ únicos), entra no site e cria o perfil. */
export async function entrarComContaNova(page, nome) {
  const id = `${nome.toLowerCase()}${Date.now().toString(36)}${(n++).toString(36)}${randomBytes(2).toString("hex")}`.slice(0, 20);
  const email = `${id}@teste.com`, senha = "senha-123";
  const r = await page.request.post(SUPABASE_FALSO + "/testes/contas", { data: { email, senha } });
  expect(r.ok()).toBeTruthy();
  await page.goto("/");
  await page.locator("#aEmail").fill(email);
  await page.locator("#aPass").fill(senha);
  await page.locator("#aSubmit").click();
  await expect(page.getByRole("heading", { name: "Crie o seu perfil" })).toBeVisible();
  await page.locator("#psName").fill(nome);
  await page.locator("#psUser").fill(id);
  await page.getByRole("button", { name: "Criar perfil" }).click();
  await expect(page.locator("#hInicio")).toBeVisible();
  return { email, senha, username: id };
}

/** Abre uma seção pelo endereço (funciona no computador e no celular). */
export async function irPara(page, secao) {
  await page.evaluate((s) => { location.hash = s; }, secao);
}

/** Abre o "+ Novo" (barra lateral no computador, botão redondo no celular) e escolhe uma opção. */
export async function novo(page, opcao) {
  const lateral = page.locator("#sideAdd");
  if (await lateral.isVisible()) {
    await lateral.click();
    return page.locator(`#sideMenu [data-add=${opcao}]`).click();
  }
  // no celular, dentro de Compras, Binder ou Wishlist o botão já abre o cadastro daquela seção
  await page.locator("#fabMain").click();
  if (await page.locator("#fabMenu").isVisible()) await page.locator(`#fabMenu [data-add=${opcao}]`).click();
}

/** Roda um comando no banco dos testes (para criar muitos dados de uma vez) e devolve o resultado. */
export function sql(comando) {
  const env = { PGHOST: "127.0.0.1", PGPORT: "5432", PGUSER: "postgres", PGPASSWORD: "postgres", PGDATABASE: "pop", ...process.env };
  return execFileSync("psql", ["-v", "ON_ERROR_STOP=1", "-qtA", "-c", comando], { env }).toString().trim();
}

/** Uma imagem PNG pequena para as fotos dos cards. */
export const FOTO = {
  name: "card.png",
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAYAAAAJCAIAAACe+MrKAAAAEUlEQVR4nGPY0vMfDTEMUiEAdWh5SwtcFXkAAAAASUVORK5CYII=", "base64"),
};
