# Testes do site no navegador

Testes com [Playwright](https://playwright.dev) dos fluxos principais, em quatro aparelhos: Chrome no computador e no Android, e o motor do Safari (WebKit) no Mac e no iPhone:

- registrar uma compra e ver os totais no Início e no Financeiro;
- registrar dois cards num grupo novo, com o frete dividido;
- criar uma pasta no Binder e guardar um card com foto;
- seguir outra colecionadora, ela receber o aviso e seguir de volta;
- baixar os próprios dados (planilha CSV) e excluir a conta, conferindo que tudo saiu do banco;
- sem internet: abrir com a última cópia e as fotos, não deixar gravar e apagar a cópia ao sair;
- criar conta já com o @usuário e entrar pelo usuário (senha errada e usuário que não existe dão a mesma mensagem);
- login em duas etapas ([`duas-etapas.spec.mjs`](duas-etapas.spec.mjs)): ativar em Configurações (código errado não ativa), entrar pelo e-mail ou @usuário com o código, a API recusar quem só tem a senha (também quando o 2FA foi ligado em outro aparelho), trocar a senha pedindo o código e desativar. Os testes fazem o papel do app autenticador ([`totp.mjs`](totp.mjs));
- modo demonstração ([`demo.spec.mjs`](demo.spec.mjs)): pelo botão do login e pelo link `?demo`, registrar uma compra, Financeiro, Binder, Wishlist, pesquisa e seguir, sem nenhum pedido para a API ou para o Supabase, e nada fica salvo;
- pesquisa com mais de 20 pessoas (botão "Ver mais") e perfil com mais de 120 cards, que chegam em partes.
- acessibilidade com o [axe](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright) (regras WCAG 2.2 A e AA) nas telas principais e nas janelas: entrar, criar conta, criar perfil, Início, Compras (as três etapas), Grupos, Binder, detalhes do card, Wishlist, Financeiro, Colecionadores, Perfil, perfil de outra pessoa, Registrar compra, Adicionar ao Binder, Editar perfil, Configurações e Avisos ([`acessibilidade.spec.mjs`](acessibilidade.spec.mjs)). Se o axe achar algum problema, o teste falha e mostra a regra e os elementos.

Qualquer erro de JavaScript ou bloqueio da Content-Security-Policy do `index.html` faz o teste falhar. O servidor dos testes troca, só na CSP, os endereços da API e do Supabase pelos locais.

O site e a API são os de verdade, e os dados vão para um PostgreSQL preparado como o do Supabase. Só o Supabase é de mentira ([`servidor.mjs`](servidor.mjs)): ele faz o login (inclusive o login em duas etapas), assinando os tokens com o mesmo segredo que a API confere, e guarda as fotos em memória. Cada teste cria uma conta nova, então um não atrapalha o outro.

No GitHub, eles rodam sozinhos no workflow **Site** (job "Testes no navegador"). Se algum falhar, o relatório com capturas de tela fica anexado à execução.

## Rodar no computador

Precisa de Docker, Java 21 e Node 22.

```bash
# 1) banco
docker run -d --name pop-testes -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pop -p 5432:5432 postgres:17-alpine
PGHOST=127.0.0.1 PGUSER=postgres PGPASSWORD=postgres PGDATABASE=pop SENHA_POP_API=senha-dos-testes-do-site-123 testes/e2e/preparar-banco.sh

# 2) API (em outro terminal)
cd backend && ./mvnw -q package -DskipTests
DB_URL=jdbc:postgresql://127.0.0.1:5432/pop DB_USER=pop_api DB_PASSWORD=senha-dos-testes-do-site-123 \
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_JWT_SECRET=segredo-dos-testes-do-site-com-32-letras \
SUPABASE_SECRET_KEY=chave-secreta-dos-testes java -jar target/pop-collection-api.jar

# 3) testes
cd testes/e2e && npm install && npx playwright install chromium webkit
npx playwright test            # ou: npx playwright test --ui
```
