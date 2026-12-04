// Fluxos principais do site, do clique até o banco: site de verdade + API de verdade + PostgreSQL.
// Só o Supabase (login e Storage das fotos) é de mentira; veja servidor.mjs.
import { readFileSync } from "node:fs";
import { test, expect, entrarComContaNova, irPara, novo, prepararPagina, sql, FOTO, SUPABASE_JS, SUPABASE_CDN, FONTES } from "./ajuda.mjs";

test("registrar uma compra e ver os totais", async ({ page }) => {
  await entrarComContaNova(page, "Luna");
  await novo(page, "buy");
  const form = page.locator("#addDialog");
  const card = form.locator("#entries .entry");
  await card.getByLabel("Nome do photocard").fill("Karina · Armageddon · POB");
  await card.getByLabel("Grupo de K-pop").fill("aespa");
  await card.getByLabel("Onde comprou (vendedor)").fill("GOM da Bia");
  await card.getByLabel("Preço (R$)").fill("30");
  await card.getByLabel("Frete da GOM até você (R$)").fill("5.50");
  await expect(form.locator("#fTotal")).toHaveText("R$ 35,50");
  await form.getByRole("button", { name: "Registrar compra" }).click();
  await expect(form).toBeHidden();

  await irPara(page, "compras");
  await expect(page.locator("#panel")).toContainText("Karina · Armageddon · POB");
  await irPara(page, "inicio");
  await expect(page.locator("#sTotal")).toHaveText("R$ 35,50");
  await expect(page.locator("#sDue")).toHaveText("R$ 35,50");

  // continua lá depois de recarregar: foi gravado pela API
  await page.reload();
  await expect(page.locator("#sTotal")).toHaveText("R$ 35,50");
  await irPara(page, "financeiro");
  await expect(page.locator("#fin")).toContainText("R$ 35,50");
});

test("registrar dois cards num grupo novo, com o frete dividido", async ({ page }) => {
  await entrarComContaNova(page, "Luna");
  await novo(page, "buy");
  const form = page.locator("#addDialog");
  const cards = form.locator("#entries .entry");
  await cards.nth(0).getByLabel("Nome do photocard").fill("Winter · Whiplash");
  await cards.nth(0).getByLabel("Grupo de K-pop").fill("aespa");
  await cards.nth(0).getByLabel("Preço (R$)").fill("25");
  await form.getByRole("button", { name: "+ Adicionar outro photocard" }).click();
  // com dois cards, o formulário já sugere um grupo novo
  await expect(form.locator("#fGroup")).toHaveValue("new");
  await cards.nth(1).getByLabel("Nome do photocard").fill("Ningning · Whiplash");
  await cards.nth(1).getByLabel("Preço (R$)").fill("20");
  await form.getByLabel("Nome do grupo").fill("GOM de novembro");
  await form.locator("#fGroupFees").getByLabel("Frete da GOM até você (R$)").fill("10");
  await expect(form.locator("#fTotal")).toHaveText("R$ 55,00");
  await form.getByRole("button", { name: "Registrar 2 photocards" }).click();
  await expect(form).toBeHidden();

  await irPara(page, "inicio");
  await expect(page.locator("#sTotal")).toHaveText("R$ 55,00");
  await irPara(page, "compras");
  await page.locator("#openGroups").click();
  const grupos = page.locator("#groupDialog");
  await expect(grupos.locator("#gItems")).toContainText("GOM de novembro");
  await expect(grupos.locator("#gItems")).toContainText("R$ 55,00");
});

test("criar uma pasta no Binder e guardar um card com foto", async ({ page }) => {
  await entrarComContaNova(page, "Luna");
  await irPara(page, "binder");
  await page.locator("#bFolders").getByRole("button", { name: "Nova pasta" }).click();
  await page.locator("#fdName").fill("aespa");
  await page.getByRole("button", { name: "Criar pasta" }).click();
  await expect(page.locator("#bFolderHead")).toContainText("aespa");

  await novo(page, "binder");
  const form = page.locator("#binderDialog");
  const card = form.locator("#bdEntries .entry");
  await card.locator("input[type=file]").setInputFiles(FOTO);
  await expect(card.locator(".drop img")).toBeVisible();
  await card.getByLabel("Nome do photocard").fill("Giselle · Drama");
  await card.getByLabel("Grupo de K-pop").fill("aespa");
  await form.getByRole("button", { name: "Adicionar ao Binder" }).click();
  await expect(form).toBeHidden();

  // depois de recarregar, a foto vem do Storage pelo link que a API assinou
  await page.reload();
  await irPara(page, "binder");
  await page.locator("#bFolders .folder", { hasText: "aespa" }).click();
  const foto = page.locator("#bGrid img").first();
  await foto.scrollIntoViewIfNeeded();
  await expect(foto).toHaveAttribute("src", /^http:\/\/127\.0\.0\.1:54321\/storage\/v1\/object\/sign\/photocards\//);
  await expect.poll(() => foto.evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator("#bGrid").getByRole("button", { name: "Giselle · Drama" })).toBeVisible();
});

test("selecionar cards no Binder, mover para uma pasta nova e excluir", async ({ page }) => {
  const conta = await entrarComContaNova(page, "Mina");
  for (const nome of ["Karina · Drama", "Winter · Drama"]) {
    await novo(page, "binder");
    const form = page.locator("#binderDialog");
    const card = form.locator("#bdEntries .entry");
    await card.locator("input[type=file]").setInputFiles(FOTO); // no Binder a foto é obrigatória
    await expect(card.locator(".drop img")).toBeVisible();
    await card.getByLabel("Nome do photocard").fill(nome);
    await card.getByLabel("Grupo de K-pop").fill("aespa");
    await form.getByRole("button", { name: "Adicionar ao Binder" }).click();
    await expect(form).toBeHidden();
  }
  const id = sql(`select id from auth.users where email = '${conta.email}'`);
  await irPara(page, "binder");
  const grade = page.locator("#bGrid"), barra = page.locator("#bSelBar");
  const selecionarOsDois = async () => {
    await page.locator("#bSelect").click();
    await grade.getByRole("button", { name: "Karina · Drama" }).click();
    await grade.getByRole("button", { name: "Winter · Drama" }).click();
    await expect(barra).toContainText("2 selecionados");
  };

  // "+ Nova pasta" abre a janela de pasta do site, e os cards selecionados vão para ela
  await selecionarOsDois();
  await barra.getByLabel("Mover para a pasta").selectOption("new");
  await page.locator("#fdName").fill("Drama");
  await page.getByRole("button", { name: "Criar pasta" }).click();
  await expect(page.locator("#toast")).toHaveText("2 cards movidos para Drama.");
  await expect(barra).toBeHidden();
  expect(sql(`select count(*) from public.cards c join public.folders f on f.id = c.folder_id where c.user_id = '${id}' and f.name = 'Drama'`)).toBe("2");

  // "Excluir" pede confirmação, e só então apaga os dois de uma vez
  await selecionarOsDois();
  await barra.getByRole("button", { name: "Excluir" }).click();
  await expect(barra).toContainText("Excluir 2 cards selecionados?");
  await barra.getByRole("button", { name: "Cancelar" }).click();
  expect(sql(`select count(*) from public.cards where user_id = '${id}'`)).toBe("2");
  await barra.getByRole("button", { name: "Excluir" }).click();
  await barra.getByRole("button", { name: "Sim, excluir" }).click();
  await expect(page.locator("#toast")).toHaveText("2 cards apagados.");
  await expect(grade.getByRole("button", { name: "Karina · Drama" })).toHaveCount(0);
  expect(sql(`select count(*) from public.cards where user_id = '${id}'`)).toBe("0");
});

test("seguir outra colecionadora e ela receber o aviso", async ({ page, browser }) => {
  // a Jiwoo usa outro navegador
  const ctx = await browser.newContext({ locale: "pt-BR" });
  const jiwooPage = await ctx.newPage();
  const errosJiwoo = await prepararPagina(jiwooPage);
  const jiwoo = await entrarComContaNova(jiwooPage, "Jiwoo");

  const luna = await entrarComContaNova(page, "Luna");
  await irPara(page, "busca");
  await page.locator("#sQuery, #navQuery").locator("visible=true").fill(jiwoo.username);
  await page.locator("#sResults").getByRole("link", { name: new RegExp("Jiwoo") }).click();
  await expect(page.locator("#vProf")).toContainText("@" + jiwoo.username);
  await page.locator("#vProf").getByRole("button", { name: "Seguir @" + jiwoo.username }).click();
  await expect(page.locator("#vProf").getByRole("button", { name: "Deixar de seguir @" + jiwoo.username })).toHaveText("Seguindo");
  await expect(page.locator("#vProf")).toContainText("1 seguidor");

  // a Jiwoo recarrega e vê a nova seguidora nos avisos
  await jiwooPage.reload();
  await irPara(jiwooPage, "perfil");
  await expect(jiwooPage.locator("#prof")).toContainText("1 seguidor");
  await jiwooPage.locator("#prof").getByRole("button", { name: "1 aviso novo" }).click();
  await expect(jiwooPage.locator("#ndBody")).toContainText(`@${luna.username} começou a seguir você`);
  // a Jiwoo segue de volta pelo próprio aviso
  await jiwooPage.locator("#ndBody").getByRole("button", { name: "Seguir @" + luna.username }).click();
  await expect(jiwooPage.locator("#ndBody").getByRole("button", { name: "Deixar de seguir @" + luna.username })).toBeVisible();
  expect(errosJiwoo).toEqual([]);
  await ctx.close();
});

test("pesquisa e perfil grandes chegam em partes", async ({ page, browser }) => {
  // 130 cards no Binder da Jiwoo (a API manda 120 de cada vez)
  const ctx = await browser.newContext({ locale: "pt-BR" });
  const jiwooPage = await ctx.newPage();
  await prepararPagina(jiwooPage);
  const jiwoo = await entrarComContaNova(jiwooPage, "Jiwoo");
  await ctx.close();
  sql(`insert into public.cards (user_id, name, kind, arrived, in_binder, price, arrived_at)
       select p.id, 'Card ' || lpad(i::text, 3, '0'), 'binder', true, true, 0, now() - i * interval '1 minute'
         from public.profiles p, generate_series(1, 130) i where p.username = '${jiwoo.username}'`);
  // 25 colecionadores com o mesmo começo de @ (a pesquisa mostra 20 de cada vez)
  const prefixo = "zz" + Date.now().toString(36).slice(-6);
  sql(`with novos as (select gen_random_uuid() as id, i from generate_series(1, 25) i),
            contas as (insert into auth.users (id, email) select id, '${prefixo}' || i || '@teste.com' from novos returning id)
       insert into public.profiles (id, username, display_name)
       select id, '${prefixo}' || lpad(i::text, 2, '0'), 'Pessoa ' || i from novos`);

  await entrarComContaNova(page, "Luna");
  await irPara(page, "busca");
  await page.locator("#sQuery, #navQuery").locator("visible=true").fill(prefixo);
  const pessoas = page.locator("#sResults .person");
  await expect(pessoas).toHaveCount(20);
  await page.getByRole("button", { name: "Ver mais colecionadores" }).click();
  await expect(pessoas).toHaveCount(25);
  await expect(page.getByRole("button", { name: "Ver mais colecionadores" })).toHaveCount(0);

  await irPara(page, `@${jiwoo.username}/binder`);
  await expect(page.locator("#vGrid").getByRole("button", { name: "Card 001" })).toBeVisible();
  await expect(page.locator("#vGrid").getByRole("button", { name: /^Card \d+$/ })).toHaveCount(130);
});

test("baixar os próprios dados e excluir a conta", async ({ page }) => {
  const conta = await entrarComContaNova(page, "Lia");
  await novo(page, "buy");
  const form = page.locator("#addDialog");
  await form.locator("#entries .entry").getByLabel("Nome do photocard").fill("Giselle · Supernova");
  await form.locator("#entries .entry").getByLabel("Grupo de K-pop").fill("aespa");
  await form.locator("#entries .entry").getByLabel("Preço (R$)").fill("42.5");
  await form.getByRole("button", { name: "Registrar compra" }).click();
  await expect(form).toBeHidden();

  await irPara(page, "perfil");
  await expect(page.locator("#prof")).not.toContainText("null"); // sem grupos favoritos, nada de "null" na tela
  await page.locator("#secPerfil").getByRole("button", { name: "Configurações" }).click();
  const janela = page.locator("#settingsDialog");
  await expect(janela.getByText(conta.email)).toBeVisible();

  // a planilha vem com a compra e no formato do Excel em português
  const [download] = await Promise.all([page.waitForEvent("download"), janela.getByRole("button", { name: "Baixar meus dados" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^pop-collection-meus-dados-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = readFileSync(await download.path(), "utf8");
  expect(csv.startsWith("﻿Tipo;Nome;")).toBeTruthy();
  expect(csv).toContain("Compra;Giselle · Supernova;");
  expect(csv).toContain(";42,50;");

  // excluir só funciona depois de digitar EXCLUIR
  const id = sql(`select id from auth.users where email = '${conta.email}'`);
  await janela.getByRole("button", { name: "Excluir minha conta" }).click();
  const confirmar = janela.getByRole("button", { name: "Excluir para sempre" });
  await janela.getByLabel("Para confirmar, digite EXCLUIR").fill("quero sair");
  await expect(confirmar).toBeDisabled();
  await janela.getByLabel("Para confirmar, digite EXCLUIR").fill("EXCLUIR");
  await confirmar.click();

  await expect(page.locator("#aMsg")).toHaveText("Sua conta foi excluída, com todos os seus dados e fotos.");
  expect(sql(`select count(*) from auth.users where id = '${id}'`)).toBe("0");
  expect(sql(`select count(*) from public.profiles where id = '${id}'`)).toBe("0");
  expect(sql(`select count(*) from public.cards where user_id = '${id}'`)).toBe("0");

  // e não dá mais para entrar com ela
  await page.locator("#aEmail").fill(conta.email);
  await page.locator("#aPass").fill(conta.senha);
  await page.locator("#aSubmit").click();
  await expect(page.locator("#aMsg")).toHaveText("E-mail ou senha incorretos.");
});

test("criar conta pede senha forte, mas quem já tem senha antiga continua entrando", async ({ page }) => {
  const id = `forte${Date.now().toString(36)}`;
  await page.goto("/");
  await page.locator('#authView .tabs button[data-mode="signup"]').click();
  await expect(page.locator("#aPassHint")).toHaveText("Pelo menos 8 caracteres, com letras e números.");
  await page.locator("#aEmail").fill(`${id}@teste.com`);
  await page.locator("#aUser").fill(id);
  await page.locator("#aPass").fill("12345678");
  await page.locator("#aSubmit").click();
  await expect(page.locator("#aMsg")).toHaveText("A senha precisa ter pelo menos 8 caracteres, com letras e números.");
  expect(sql(`select count(*) from auth.users where email = '${id}@teste.com'`)).toBe("0");

  await page.locator("#aPass").fill("photocard7");
  await page.locator("#aSubmit").click();
  await expect(page.getByRole("heading", { name: "Crie o seu perfil" })).toBeVisible();

  // conta criada antes da regra nova, com 6 caracteres: o login não pede a senha forte
  const antiga = { email: `${id}x@teste.com`, senha: "abc123" };
  const r = await page.request.post("http://127.0.0.1:54321/testes/contas", { data: antiga });
  expect(r.ok()).toBeTruthy();
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.locator("#aPassHint")).toBeHidden();
  await page.locator("#aEmail").fill(antiga.email);
  await page.locator("#aPass").fill(antiga.senha);
  await page.locator("#aSubmit").click();
  await expect(page.getByRole("heading", { name: "Crie o seu perfil" })).toBeVisible();
});

test("dentro de um iframe de outro site o app não carrega", async ({ page }) => {
  // qualquer página que coloque o site num iframe (aqui, uma página em branco do próprio servidor)
  await page.goto("/");
  await expect(page.locator("#aEmail")).toBeVisible(); // o app daqui de fora termina de carregar antes
  await page.evaluate(() => {
    document.body.replaceChildren();
    const f = document.createElement("iframe");
    f.src = "./"; f.width = "800"; f.height = "600";
    document.body.append(f);
  });
  const site = page.frameLocator("iframe");
  await expect(site.getByRole("heading", { name: "Abra o Pop Collection direto" })).toBeVisible();
  await expect(site.locator("#authView")).toBeHidden();
  await expect(site.getByRole("link", { name: "Abrir o Pop Collection" })).toHaveAttribute("target", "_top");
});

test("o formulário de login nunca põe a senha no endereço", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#authForm")).toHaveAttribute("method", "post");
  await expect(page.locator("#resetForm")).toHaveAttribute("method", "post");
});

test.describe("sem internet", () => {
  test.use({ serviceWorkers: "allow" });

  test("abre com a última cópia, com as fotos, e não deixa gravar", async ({ page, context }) => {
    // o supabase-js do CDN também para o service worker (que não passa pelo page.route)
    await context.route(SUPABASE_CDN,
      (r) => r.fulfill({ body: SUPABASE_JS, contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" } }));
    await context.route(FONTES, (r) => r.abort());
    await entrarComContaNova(page, "Nara");
    await novo(page, "binder");
    const form = page.locator("#binderDialog");
    const card = form.locator("#bdEntries .entry");
    await card.locator("input[type=file]").setInputFiles(FOTO);
    await card.getByLabel("Nome do photocard").fill("Karina · Dirty Work");
    await card.getByLabel("Grupo de K-pop").fill("aespa");
    await form.getByRole("button", { name: "Adicionar ao Binder" }).click();
    await expect(form).toBeHidden();

    // com internet: recarrega, o service worker assume e guarda o site e a foto
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBeTruthy();
    await page.reload();
    await irPara(page, "binder");
    const foto = page.locator("#bGrid img").first();
    await expect.poll(() => foto.evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);

    // sem internet: abre do mesmo jeito, com o aviso, o card e a foto
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("#notice")).toContainText("Sem internet: mostrando a cópia de");
    await irPara(page, "binder");
    await expect(page.locator("#bGrid").getByRole("button", { name: "Karina · Dirty Work" })).toBeVisible();
    await expect.poll(() => page.locator("#bGrid img").first().evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);

    // gravar fica desligado
    await expect(page.locator(".is-offline")).toHaveCount(1);
    expect(await page.evaluate(() => import("./js/api.js").then((m) => m.api("/api/cards", { method: "POST", body: { name: "x" } })).then(() => "gravou", (e) => e.problem.detail)))
      .toBe("Sem internet. Tente de novo quando a conexão voltar.");

    // mesmo com o login vencido, abre a última conta deste aparelho para ver
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)));
    await page.reload();
    await irPara(page, "binder");
    await expect(page.locator("#bGrid").getByRole("button", { name: "Karina · Dirty Work" })).toBeVisible();

    // a internet voltou, mas o login venceu: volta para a tela de entrar
    await context.setOffline(false);
    await expect(page.locator("#aSubmit")).toBeVisible();
  });

  test("sair da conta apaga a cópia guardada", async ({ page }) => {
    await entrarComContaNova(page, "Olga");
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("pc-offline-")).length)).toBe(2);
    await irPara(page, "perfil");
    await page.locator("#secPerfil").getByRole("button", { name: "Configurações" }).click();
    await page.locator("#settingsDialog").getByRole("button", { name: "Sair da conta" }).click();
    await expect(page.locator("#aSubmit")).toBeVisible();
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("pc-offline-")).length)).toBe(0);
    expect(await page.evaluate(() => caches.has("pc-fotos"))).toBe(false);
  });
});

test("trocar a senha em Configurações, conferindo a senha atual", async ({ page }) => {
  const conta = await entrarComContaNova(page, "Rui");
  await irPara(page, "perfil");
  await page.locator("#secPerfil").getByRole("button", { name: "Configurações" }).click();
  const janela = page.locator("#settingsDialog");
  await janela.getByRole("button", { name: "Trocar senha" }).click();

  // senha atual errada: não troca
  await janela.getByLabel("Senha atual").fill("errada-123");
  await janela.getByLabel("Nova senha").fill("nova-senha-456");
  await janela.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.locator("#stPassMsg")).toHaveText("A senha atual não confere.");

  // senha nova fraca: nem chega a conferir
  await janela.getByLabel("Senha atual").fill(conta.senha);
  await janela.getByLabel("Nova senha").fill("12345678");
  await janela.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.locator("#stPassMsg")).toContainText("letras e números");

  await janela.getByLabel("Nova senha").fill("nova-senha-456");
  await janela.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.locator("#toast")).toHaveText("Senha trocada.");
  await expect(page.locator("#stPassForm")).toBeHidden();

  // sai e entra com a senha nova; a antiga não serve mais
  await janela.getByRole("button", { name: "Sair da conta" }).click();
  await page.locator("#aEmail").fill(conta.email);
  await page.locator("#aPass").fill(conta.senha);
  await page.locator("#aSubmit").click();
  await expect(page.locator("#aMsg")).toHaveText("E-mail ou senha incorretos.");
  await page.locator("#aPass").fill("nova-senha-456");
  await page.locator("#aSubmit").click();
  await expect(page.locator("#appView")).toBeVisible();
  await expect(page.locator("#authView")).toBeHidden();
});

test("criar conta com @usuário e entrar pelo usuário, sem revelar quem tem conta", async ({ page }) => {
  const id = ("isa" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)).slice(0, 20);
  const email = `${id}@teste.com`, senha = "senha-123";
  await page.goto("/");
  await page.getByRole("tab", { name: "Criar conta" }).click();
  await expect(page.locator("#aUserWrap")).toBeVisible();
  await page.locator("#aEmail").fill(email);
  await page.locator("#aUser").fill("@" + id.toUpperCase());
  await expect(page.locator("#aUserMsg")).toHaveText(`@${id} está livre.`);
  await page.locator("#aPass").fill(senha);
  await page.locator("#aSubmit").click();

  // o @usuário escolhido no cadastro já vem na tela "Crie o seu perfil"
  await expect(page.getByRole("heading", { name: "Crie o seu perfil" })).toBeVisible();
  await expect(page.locator("#psUser")).toHaveValue(id);
  await page.locator("#psName").fill("Isa");
  await page.getByRole("button", { name: "Criar perfil" }).click();
  await expect(page.locator("#hInicio")).toBeVisible();

  // agora o @usuário está em uso para quem for se cadastrar
  const livre = await page.request.get(`${process.env.API_URL || "http://127.0.0.1:8080"}/api/publico/usuario-disponivel?username=${id}`);
  expect((await livre.json()).disponivel).toBe(false);

  // sai e entra de novo pelo @usuário
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator("#aEmail")).toBeVisible();
  await expect(page.locator("#aEmail").locator("xpath=..")).toContainText("E-mail ou usuário");

  // senha errada e usuário que não existe recebem a mesma mensagem
  await page.locator("#aEmail").fill(id);
  await page.locator("#aPass").fill("senha-errada-1");
  await page.locator("#aSubmit").click();
  await expect(page.locator("#aMsg")).toHaveText("Usuário ou senha incorretos.");
  await page.locator("#aEmail").fill("ninguem.tem.esse");
  await page.locator("#aSubmit").click();
  await expect(page.locator("#aMsg")).toHaveText("Usuário ou senha incorretos.");

  await page.locator("#aEmail").fill("@" + id);
  await page.locator("#aPass").fill(senha);
  await page.locator("#aSubmit").click();
  await expect(page.locator("#hInicio")).toBeVisible();
});
