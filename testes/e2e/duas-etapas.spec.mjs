// Login em duas etapas (2FA): ativar em Configurações, entrar com o código, a API recusar quem só tem a senha,
// trocar a senha pedindo o código e desativar. Os testes fazem o papel do app autenticador (totp.mjs).
import { test, expect, entrarComContaNova, irPara, prepararPagina } from "./ajuda.mjs";
import { codigo } from "./totp.mjs";

const SUPABASE = "http://127.0.0.1:54321";
const API = process.env.API_URL || "http://127.0.0.1:8080";

async function abrirConfiguracoes(page) {
  await irPara(page, "perfil");
  await page.locator("#secPerfil").getByRole("button", { name: "Configurações" }).click();
  const janela = page.locator("#settingsDialog");
  await expect(janela.getByRole("button", { name: /^(Ativar|Desativar)$/ })).toBeEnabled();
  return janela;
}

/** Ativa o 2FA e devolve a chave (a que a pessoa guardaria no app autenticador). */
async function ativar(page) {
  const janela = await abrirConfiguracoes(page);
  await janela.getByRole("button", { name: "Ativar", exact: true }).click();
  await expect(janela.getByRole("img", { name: "QR code para o app autenticador" })).toBeVisible();
  const chave = (await janela.locator("#st2faKey").textContent()).trim();
  expect(chave).toMatch(/^[A-Z2-7]{16,}$/);

  // código errado não ativa
  const errado = codigo(chave) === "000000" ? "111111" : "000000";
  await janela.locator("#st2faCode").fill(errado);
  await janela.locator("#st2faGo").click();
  await expect(page.locator("#st2faMsg")).toHaveText("Código incorreto. Confira o app autenticador e tente de novo.");

  await janela.locator("#st2faCode").fill(codigo(chave));
  await janela.locator("#st2faGo").click();
  await expect(page.locator("#toast")).toHaveText("Login em duas etapas ativado.");
  await expect(janela.locator("#st2faOn")).toBeVisible();
  await expect(janela.getByRole("button", { name: "Desativar", exact: true })).toBeVisible();
  return { janela, chave };
}

async function entrar(page, usuario, senha) {
  await page.locator("#aEmail").fill(usuario);
  await page.locator("#aPass").fill(senha);
  await page.locator("#aSubmit").click();
}

test("ativar o login em duas etapas, entrar com o código e desativar", async ({ page }) => {
  const conta = await entrarComContaNova(page, "Luna");
  const { janela, chave } = await ativar(page);

  // sai e entra de novo: depois da senha, a tela do código
  await janela.getByRole("button", { name: "Sair da conta" }).click();
  await entrar(page, conta.email, conta.senha);
  await expect(page.getByRole("heading", { name: "Código de verificação" })).toBeVisible();
  await expect(page.locator("#appView")).toBeHidden();
  const errado = codigo(chave) === "000000" ? "111111" : "000000";
  await page.getByLabel("Código", { exact: true }).fill(errado);
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator("#mfaMsg")).toHaveText("Código incorreto. Confira o app autenticador e tente de novo.");
  await page.getByLabel("Código", { exact: true }).fill(codigo(chave));
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator("#appView")).toBeVisible();

  // recarregar não pede o código de novo
  await page.reload();
  await expect(page.locator("#appView")).toBeVisible();
  await expect(page.locator("#mfaView")).toBeHidden();

  // pelo @usuário também pede o código
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await entrar(page, "@" + conta.username, conta.senha);
  await expect(page.getByRole("heading", { name: "Código de verificação" })).toBeVisible();
  // "Entrar com outra conta" volta para o login
  await page.getByRole("button", { name: "Entrar com outra conta" }).click();
  await expect(page.locator("#aEmail")).toBeVisible();
  await entrar(page, conta.email, conta.senha);
  await page.getByLabel("Código", { exact: true }).fill(codigo(chave));
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.locator("#appView")).toBeVisible();

  // desativar pede o código
  const config = await abrirConfiguracoes(page);
  await config.getByRole("button", { name: "Desativar", exact: true }).click();
  await config.locator("#st2faCode").fill(codigo(chave));
  await config.locator("#st2faGo").click();
  await expect(page.locator("#toast")).toHaveText("Login em duas etapas desativado.");
  await expect(config.locator("#st2faOn")).toBeHidden();

  // sem 2FA, só a senha basta
  await config.getByRole("button", { name: "Sair da conta" }).click();
  await entrar(page, conta.email, conta.senha);
  await expect(page.locator("#appView")).toBeVisible();
});

test("com o 2FA ligado, só a senha não abre a API", async ({ page }) => {
  const conta = await entrarComContaNova(page, "Mina");
  await ativar(page);
  // alguém com a senha chama a API direto, sem passar pela tela do código
  const login = await page.request.post(`${SUPABASE}/auth/v1/token?grant_type=password`, { data: { email: conta.email, password: conta.senha } });
  const { access_token } = await login.json();
  const chamar = () => page.request.get(`${API}/api/colecao`, { headers: { Authorization: "Bearer " + access_token } });
  // a API guarda o "esta conta não tem 2FA" por até 30 s (para não perguntar ao banco a cada chamada)
  await expect.poll(async () => (await chamar()).status(), { timeout: 45_000, intervals: [2_000] }).toBe(403);
  expect((await (await chamar()).json()).codigo).toBe("2fa-pendente");
});

test("2FA ligado em outro aparelho: este pede o código na próxima chamada", async ({ page, browser }) => {
  const conta = await entrarComContaNova(page, "Yuna");
  // outro aparelho, já logado só com a senha (antes de o 2FA existir)
  const outro = await browser.newContext();
  const aba = await outro.newPage();
  await prepararPagina(aba);
  await aba.goto("/");
  await entrar(aba, conta.email, conta.senha);
  await expect(aba.locator("#appView")).toBeVisible();

  const { chave } = await ativar(page);
  // a API guarda o "não tem 2FA" por até 30 s
  await aba.waitForTimeout(31_000);
  await aba.evaluate(() => { location.hash = "binder"; });
  await aba.reload();
  await expect(aba.getByRole("heading", { name: "Código de verificação" })).toBeVisible({ timeout: 20_000 });
  await aba.getByLabel("Código", { exact: true }).fill(codigo(chave));
  await aba.getByRole("button", { name: "Confirmar" }).click();
  await expect(aba.locator("#appView")).toBeVisible();
  await outro.close();
});

test("trocar a senha com o 2FA ligado pede o código", async ({ page }) => {
  const conta = await entrarComContaNova(page, "Bia");
  const { janela, chave } = await ativar(page);
  await janela.getByRole("button", { name: "Trocar senha" }).click();
  await janela.getByLabel("Senha atual").fill(conta.senha);
  await janela.getByLabel("Nova senha").fill("nova-senha-456");
  await janela.locator("#stPassCode").fill(codigo(chave) === "000000" ? "111111" : "000000");
  await janela.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.locator("#stPassMsg")).toHaveText("Código incorreto. Confira o app autenticador e tente de novo.");
  await janela.locator("#stPassCode").fill(codigo(chave));
  await janela.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.locator("#toast")).toHaveText("Senha trocada.");
  // a sessão continua com o código: o app segue funcionando
  await page.keyboard.press("Escape");
  await irPara(page, "binder");
  await expect(page.locator("#mfaView")).toBeHidden();
});
