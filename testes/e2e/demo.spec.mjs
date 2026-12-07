// Modo demonstração: o app com a coleção de exemplo, sem conta e sem servidor. Nada sai do navegador.
import { test, expect, irPara, novo } from "./ajuda.mjs";

/** Guarda os pedidos que iriam para a API ou para o Supabase (na demonstração, nenhum). */
function vigiarRede(page) {
  const pedidos = [];
  page.on("request", (r) => {
    const u = r.url();
    // a página sempre dá um "acorda" na API ao abrir, antes de qualquer login (js/api.js)
    if (/:8080\//.test(u) && !u.endsWith("/actuator/health")) pedidos.push(u);
    if (/:54321\//.test(u)) pedidos.push(u);
  });
  return pedidos;
}

test("ver a demonstração pelo login, mexer à vontade e nada ficar salvo", async ({ page }) => {
  const pedidos = vigiarRede(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Ver demonstração" }).click();
  await expect(page.locator("#demoBar")).toBeVisible();
  await expect(page.locator("#hInicio")).toBeVisible();
  await expect(page.locator("#sTotal")).toHaveText("R$ 527,80");

  // registrar uma compra muda os totais (só nesta aba)
  await novo(page, "buy");
  const form = page.locator("#addDialog");
  const card = form.locator("#entries .entry");
  await card.getByLabel("Nome do photocard").fill("Karina · Whiplash · POB");
  await card.getByLabel("Grupo de K-pop").fill("aespa");
  await card.getByLabel("Preço (R$)").fill("30");
  await form.getByRole("button", { name: "Registrar compra" }).click();
  await expect(form).toBeHidden();
  await irPara(page, "inicio");
  await expect(page.locator("#sTotal")).toHaveText("R$ 557,80");
  await irPara(page, "compras");
  await expect(page.locator("#panel")).toContainText("Karina · Whiplash · POB");

  // o Financeiro faz a mesma conta da API
  await irPara(page, "financeiro");
  await expect(page.locator("#fin")).toContainText("R$ 557,80");

  // Binder e Wishlist com as pastas de exemplo
  await irPara(page, "binder");
  await expect(page.locator("#bFolders")).toContainText("NewJeans");
  await irPara(page, "wishlist");
  await expect(page.locator("#secBinder")).toContainText("Sonhos");

  // Configurações mostra só o que funciona sem conta
  await irPara(page, "perfil");
  await page.locator("#secPerfil").getByRole("button", { name: "Configurações" }).click();
  const janela = page.locator("#settingsDialog");
  await expect(janela.getByRole("button", { name: "Baixar meus dados" })).toBeVisible();
  await expect(janela.getByRole("button", { name: "Trocar senha" })).toBeHidden();
  await expect(janela.getByRole("button", { name: "Excluir minha conta" })).toBeHidden();
  await expect(page.locator("#st2fa")).toBeHidden();
  await page.keyboard.press("Escape");

  // nada foi para a API nem para o Supabase
  expect(pedidos).toEqual([]);

  // sair da demonstração volta ao login, e a compra de mentira sumiu
  await page.getByRole("button", { name: "Sair da demonstração" }).click();
  await expect(page.locator("#aEmail")).toBeVisible();
  await page.getByRole("button", { name: "Ver demonstração" }).click();
  await expect(page.locator("#sTotal")).toHaveText("R$ 527,80");
});

test("link direto ?demo abre a demonstração, com pesquisa e seguir", async ({ page }) => {
  const pedidos = vigiarRede(page);
  await page.goto("/?demo");
  await expect(page.locator("#demoBar")).toBeVisible();
  await irPara(page, "busca");
  await page.locator("#sQuery, #navQuery").locator("visible=true").fill("hana");
  await page.locator("#sResults").getByRole("link", { name: /Hana/ }).click();
  await expect(page.locator("#vProf")).toContainText("@hana.wish");
  await page.locator("#vProf").getByRole("button", { name: "Seguir @hana.wish" }).click();
  await expect(page.locator("#vProf").getByRole("button", { name: "Deixar de seguir @hana.wish" })).toHaveText("Seguindo");
  // a Jiwoo mostra o Binder dela, com os desenhos de exemplo
  await page.evaluate(() => { location.hash = "@jiwoo.cards"; });
  await expect(page.locator("#secVisita")).toContainText("Wonyoung · Kitsch");
  await expect(page.locator("#secVisita img[src*='demo/fotos/']").first()).toBeVisible();
  expect(pedidos).toEqual([]);
});
