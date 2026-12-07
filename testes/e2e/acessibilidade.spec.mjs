// Acessibilidade das telas principais com o axe (regras WCAG 2.2 A e AA), no computador e no celular.
// Qualquer problema encontrado faz o teste falhar e aparece na mensagem: regra, o que é e quais elementos.
import AxeBuilder from "@axe-core/playwright";
import { test, expect, entrarComContaNova, irPara, novo, prepararPagina, FOTO } from "./ajuda.mjs";
import { codigo } from "./totp.mjs";

const REGRAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

/** Roda o axe na página como ela está e falha mostrando cada problema. */
async function conferir(page, tela) {
  // espera as animações e as fotos, para o axe ver as cores finais
  await page.waitForFunction(() => [...document.images].filter((i) => i.offsetParent).every((i) => i.complete), null, { timeout: 10_000 });
  // preload: false: o axe não baixa de novo o CSS (o Google Fonts fica fora da Content-Security-Policy dos testes)
  const { violations } = await new AxeBuilder({ page }).withTags(REGRAS).options({ preload: false }).analyze();
  const problemas = violations.map((v) =>
    `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 6).map((n) => n.target.join(" ")).join("\n    ")}`);
  expect(problemas, `problemas de acessibilidade em "${tela}"`).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  // sem animações: o axe confere as cores já no estado final
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("acessibilidade: entrar e criar conta", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#aEmail")).toBeVisible();
  await conferir(page, "Entrar");
  await page.getByRole("tab", { name: "Criar conta" }).click();
  await expect(page.locator("#aUser")).toBeVisible();
  await conferir(page, "Criar conta");
});

test("acessibilidade: telas do app e janelas", async ({ page }) => {
  test.slow(); // muitas telas, nas duas larguras
  await entrarComContaNova(page, "Luna");

  // dados: uma compra, um card no Binder (com foto) e um na Wishlist
  await novo(page, "buy");
  const compra = page.locator("#addDialog");
  await conferir(page, "Registrar compra");
  const c = compra.locator("#entries .entry");
  await c.getByLabel("Nome do photocard").fill("Karina · Armageddon · POB");
  await c.getByLabel("Grupo de K-pop").fill("aespa");
  await c.getByLabel("Preço (R$)").fill("30");
  await compra.getByRole("button", { name: "Registrar compra" }).click();
  await expect(compra).toBeHidden();

  await novo(page, "binder");
  const binder = page.locator("#binderDialog");
  await conferir(page, "Adicionar ao Binder");
  const b = binder.locator("#bdEntries .entry");
  await b.locator("input[type=file]").setInputFiles(FOTO);
  await expect(b.locator(".drop img")).toBeVisible();
  await b.getByLabel("Nome do photocard").fill("Giselle · Drama");
  await b.getByLabel("Grupo de K-pop").fill("aespa");
  await binder.getByRole("button", { name: "Adicionar ao Binder" }).click();
  await expect(binder).toBeHidden();

  // as seções
  await irPara(page, "inicio");
  await expect(page.locator("#hInicio")).toBeVisible();
  await expect(page.locator("#sTotal")).toHaveText("R$ 30,00");
  await conferir(page, "Início");

  await irPara(page, "compras");
  await expect(page.locator("#panel")).toContainText("Karina");
  for (const aba of ["pay", "arr", "col"]) {
    await page.locator(`#mainTabs [data-tab="${aba}"]`).click();
    await conferir(page, `Compras (${aba})`);
  }
  await page.locator("#openGroups").click();
  await expect(page.locator("#groupDialog")).toBeVisible();
  await conferir(page, "Grupos");
  await page.keyboard.press("Escape");

  await irPara(page, "binder");
  await expect(page.locator("#bGrid").getByRole("button", { name: "Giselle · Drama" })).toBeVisible();
  await conferir(page, "Binder");
  await page.locator("#bGrid").getByRole("button", { name: "Giselle · Drama" }).click();
  await expect(page.locator("#cardDialog")).toBeVisible();
  await conferir(page, "Detalhes do card");
  await page.keyboard.press("Escape");

  await irPara(page, "wishlist");
  await expect(page.locator("#hBinder")).toHaveText(/Wishlist/);
  await conferir(page, "Wishlist");

  await irPara(page, "financeiro");
  await expect(page.locator("#fin")).toContainText("R$ 30,00");
  await conferir(page, "Financeiro");

  await irPara(page, "busca");
  await expect(page.locator("#hBusca")).toBeVisible();
  await conferir(page, "Colecionadores");

  await irPara(page, "perfil");
  await expect(page.locator("#pName")).toHaveText("Luna");
  await conferir(page, "Perfil");
  await page.locator("#prof").getByRole("button", { name: "Editar", exact: true }).click();
  await expect(page.locator("#profileDialog")).toBeVisible();
  await conferir(page, "Editar perfil");
  await page.keyboard.press("Escape");
  await page.locator("#prof").getByRole("button", { name: /configura/i }).click();
  await expect(page.locator("#settingsDialog")).toBeVisible();
  await conferir(page, "Configurações");
  await page.keyboard.press("Escape");
  await page.locator("#prof").getByRole("button", { name: /avisos/i }).click();
  await conferir(page, "Avisos");
});

test("acessibilidade: criar perfil e perfil de outra pessoa", async ({ page, browser }) => {
  // a Jiwoo cria a conta em outro navegador
  const ctx = await browser.newContext({ locale: "pt-BR" });
  const outra = await ctx.newPage();
  const errosJiwoo = await prepararPagina(outra);
  const jiwoo = await entrarComContaNova(outra, "Jiwoo");

  // primeira vez entrando: a tela de criar o perfil
  const email = `luna${Date.now().toString(36)}@teste.com`;
  expect((await page.request.post("http://127.0.0.1:54321/testes/contas", { data: { email, senha: "senha-123" } })).ok()).toBeTruthy();
  await page.goto("/");
  await page.locator("#aEmail").fill(email);
  await page.locator("#aPass").fill("senha-123");
  await page.locator("#aSubmit").click();
  await expect(page.getByRole("heading", { name: "Crie o seu perfil" })).toBeVisible();
  await conferir(page, "Crie o seu perfil");
  await page.locator("#psName").fill("Luna");
  await page.locator("#psUser").fill("l" + Date.now().toString(36));
  await page.getByRole("button", { name: "Criar perfil" }).click();
  await expect(page.locator("#hInicio")).toBeVisible();

  await irPara(page, "@" + jiwoo.username);
  await expect(page.locator("#vProf")).toContainText("@" + jiwoo.username);
  await conferir(page, "Perfil de outra pessoa");
  expect(errosJiwoo).toEqual([]);
  await ctx.close();
});

test("acessibilidade: login em duas etapas", async ({ page }) => {
  const conta = await entrarComContaNova(page, "Luna");
  await irPara(page, "perfil");
  await page.locator("#prof").getByRole("button", { name: /configura/i }).click();
  await expect(page.locator("#st2fa")).toBeEnabled();
  await page.locator("#st2fa").click();
  await expect(page.locator("#st2faKey")).not.toBeEmpty();
  await conferir(page, "Configurações: ativar o login em duas etapas");
  const chave = (await page.locator("#st2faKey").textContent()).trim();
  await page.locator("#st2faCode").fill(codigo(chave));
  await page.locator("#st2faGo").click();
  await expect(page.locator("#st2faOn")).toBeVisible();
  await conferir(page, "Configurações: login em duas etapas ativado");
  await page.locator("#stLogout").click();
  await page.locator("#aEmail").fill(conta.email);
  await page.locator("#aPass").fill(conta.senha);
  await page.locator("#aSubmit").click();
  await expect(page.locator("#mfaView")).toBeVisible();
  await conferir(page, "Código de verificação");
});

test("acessibilidade: modo demonstração", async ({ page }) => {
  await page.goto("/?demo");
  await expect(page.locator("#demoBar")).toBeVisible();
  await expect(page.locator("#sTotal")).not.toBeEmpty();
  await conferir(page, "Demonstração: Início");
  await irPara(page, "binder");
  await expect(page.locator("#bFolders")).toContainText("aespa");
  await conferir(page, "Demonstração: Binder");
});
