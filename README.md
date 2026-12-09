<div align="center">

<img src="icons/icon-512.png" alt="" width="96">

# Pop Collection

Controle as compras, os pagamentos e a chegada dos seus photocards, monte o Binder e a Wishlist e siga outros colecionadores.

[English](README.en.md) · **Português**

[![Abrir o app](https://img.shields.io/badge/abrir_o_app-8a5cff?style=for-the-badge)](https://renokkj.github.io/pop-collection/)

[![Testes da API](https://github.com/renokkj/pop-collection/actions/workflows/backend.yml/badge.svg?branch=main)](https://github.com/renokkj/pop-collection/actions/workflows/backend.yml)
[![Cobertura da API](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/renokkj/pop-collection/selos/cobertura.json)](https://github.com/renokkj/pop-collection/actions/workflows/backend.yml)
[![Testes do site](https://github.com/renokkj/pop-collection/actions/workflows/site.yml/badge.svg?branch=main)](https://github.com/renokkj/pop-collection/actions/workflows/site.yml)
[![CodeQL](https://github.com/renokkj/pop-collection/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/renokkj/pop-collection/actions/workflows/codeql.yml)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Java 21](https://img.shields.io/badge/Java_21-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-6DB33F?logo=springboot&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-222222?logo=githubpages&logoColor=white)

<br>

<img src="docs/inicio-computador.png" alt="Tela inicial do Pop Collection no computador" width="68%">&nbsp;
<img src="docs/inicio-celular.png" alt="Tela inicial do Pop Collection no celular" width="24%">

<sub>Telas com dados de exemplo.</sub>

</div>

## Novidades

- **Visual novo:** escuro, em roxo e com estrelas. Estilo plano e de alto contraste, com títulos grandes em Inter Tight, cards com contorno fino e botões em pílula. No computador, o menu virou uma barra no topo.
- **Logo e ícone novos:** os dois photocards inclinados, agora em roxo e lilás com uma estrela.
- **Entrar com e-mail ou @usuário,** e o @usuário já é escolhido no cadastro, com aviso na hora se ele está livre.
- **Seus dados:** baixe tudo numa planilha, troque a senha ou exclua a conta, em Configurações.
- **Excluir vários de uma vez:** em Selecionar, no Binder e na Wishlist, com uma confirmação que diz quantos cards saem.
- **Reenviar o e-mail de confirmação** direto da tela de entrar.
- **Sem internet:** o app abre com a última cópia da sua coleção.
- **Mais segurança:** limite de chamadas na API, Content-Security-Policy, senhas mais fortes, CodeQL e Dependabot.

## Sobre o projeto

Criei o Pop Collection para resolver um problema meu: acompanhar quanto já paguei, o que falta pagar e quais photocards ainda estão a caminho. Depois ele virou também o lugar da minha coleção (o Binder) e dos cards que eu quero ter (a Wishlist), e ganhou perfis para ver a coleção de outras pessoas e seguir quem coleciona os mesmos grupos. Foi o primeiro projeto que idealizei do zero, da ideia ao app publicado.

## O que o app faz

O app tem cinco seções: **Início**, **Compras**, **Binder**, **Wishlist** e **Financeiro**, além do seu **Perfil** e da busca de **Colecionadores**. No computador, tudo fica na barra do topo: as seções, a busca de colecionadores, o "+ Novo" e o seu perfil. No celular, as seções ficam na barra de baixo, e a busca e o perfil, no topo.

### Compras

- **Registrar compra:** foto, nome, grupo de K-pop, vendedor, categoria, preço, fretes e data da compra. O total é calculado sozinho. Dá para registrar vários cards de uma vez com "+ Adicionar outro photocard".
- **Colar a foto:** no computador, copie uma imagem e aperte Ctrl+V (Cmd+V no Mac) no cadastro.
- **Categorias:** Individual ou CEG, Nacional ou Internacional. O formulário mostra só os fretes e a taxa de importação de cada categoria. Na CEG, você informa só a sua parte do que é dividido.
- **Presente:** um card que você ganhou não tem custo e vai direto para a Chegada.
- **Grupos:** os cards comprados juntos ficam num grupo, e os fretes e a taxa contam uma vez só. Registrar dois ou mais cards de uma vez cria o grupo sozinho. Na página do grupo dá para registrar um card comprado depois, trazer um card já cadastrado, tirar um card do grupo e editar o nome, a categoria e os fretes.
- **Três etapas:** Pagamento (falta pagar), Chegada (pago, a caminho) e Concluídas (já chegou). Cada etapa explica o que fazer nela, e a compra passa sozinha para a próxima.
- **Busca e filtros** por nome, artista ("Todos os artistas") e categoria.

### Binder

- **A coleção em grade, só com as fotos.** Toda compra que chega entra no Binder sozinha.
- **Adicionar ao Binder:** para os cards que você já tem, com foto, nome e grupo, sem valores.
- **Pastas** com nome e capa. Excluir uma pasta não apaga os cards.
- **Detalhes ao tocar na foto:** uma compra mostra vendedor, valores, pagamento e chegada; um card do Binder mostra grupo e data. Dá para mover de pasta, editar e excluir.
- **Excluir uma compra pelo Binder** pergunta se é para tirar só do Binder (a compra continua em Concluídas) ou excluir o card e a compra.
- **Selecionar** vários cards para mover de pasta (inclusive para uma pasta nova), definir o grupo ou excluir de uma vez. Antes de excluir, o app diz quantos cards saem; os que vieram de compra saem só do Binder, e a compra continua em Concluídas.

### Wishlist

- **Os cards que você quer ter**, com foto, nome, grupo e pastas próprias. Também dá para selecionar vários para mover de pasta ou excluir.
- **Adquiri este photocard:** "Comprei" abre o cadastro de compra já preenchido, e o card entra em Pagamento; "Já está comigo" leva o card direto para o Binder. O card não é duplicado.

### Início e Financeiro

- **Início:** total investido, já pago e falta pagar; quantos cards aguardam pagamento, estão a caminho, estão no Binder e na Wishlist; pagamentos pendentes com "Marcar pago"; próximas chegadas com "Chegou ✓".
- **Financeiro:** quanto foi em photocards, fretes e taxas; gasto dos últimos 12 meses em colunas; gasto por mês e por categoria. Só as compras entram nos valores.

### Comunidade

- **Perfil:** foto, nome, @username e até 5 grupos favoritos, com o Binder e a Wishlist em carrossel. Cada um pode ficar visível para todos ou só para você.
- **Colecionadores:** busque pessoas por @username, nome ou grupo favorito (ex.: aespa) e veja o Binder e a Wishlist delas.
- **Seguir:** siga outros colecionadores e veja as listas de seguidores e seguindo de cada perfil.
- **Avisos:** quando alguém começa a seguir você, aparece um aviso no perfil, com o botão "Seguir de volta".
- Valores, pagamentos e compras em andamento nunca aparecem para outras pessoas.

### Para todo o app

- **Contas individuais:** seus cards, valores e compras só você edita e vê; os outros veem apenas o que você deixar visível no perfil.
- **Entrar com e-mail ou @usuário:** no cadastro você já escolhe o @usuário, e o app avisa na hora se ele está livre. A senha precisa de pelo menos 8 caracteres, com letras e números.
- **Botão + no celular:** em Compras, no Binder e na Wishlist ele abre o cadastro da seção; nas outras telas, mostra as opções. No computador, o mesmo fica no "+ Novo".
- **Recuperar a senha** pelo link "Esqueci minha senha", e **reenviar o e-mail de confirmação** se o link do cadastro não chegou.
- **Configurações:** na engrenagem do Perfil, veja o e-mail da conta, saia, troque a senha (o app confere a senha atual antes), baixe todos os seus cards, valores e grupos numa planilha que abre no Excel e no Google Planilhas, ou exclua a conta com tudo o que há nela (é preciso digitar EXCLUIR para confirmar).
- **Visual escuro em roxo, com estrelas:** plano e de alto contraste, títulos grandes, cards com contorno fino e botões em pílula.
- **Instalar como app:** no celular ou no computador, adicione o site à tela inicial.
- **Sem internet:** o app abre com a última cópia da sua coleção e as fotos que você já viu, com um aviso de quando ela é. Registrar e editar voltam quando a conexão voltar. Ao sair da conta, a cópia é apagada do aparelho.

## Como funciona

```mermaid
flowchart LR
    W[Wishlist] -->|Comprei| P
    W -->|Já está comigo| B
    N[+ Registrar compra] --> P[Pagamento]
    N -->|presente| C
    P -->|tudo pago| C[Chegada]
    C -->|Chegou ✓| B[Binder]
    A[+ Adicionar ao Binder] --> B
```

1. **Registrar:** a compra entra em Pagamento (ou direto na Chegada, se for presente).
2. **Pagamento:** marque cada valor pago. Num grupo, os fretes e a taxa são marcados uma vez só, no próprio grupo.
3. **Chegada:** com tudo pago, o card espera aqui até você tocar em "Chegou ✓".
4. **Binder:** o card que chegou aparece na grade, e a compra fica em Concluídas com os valores.
5. **Wishlist:** quando conseguir um card desejado, toque em "Adquiri este photocard".

## Telas

<table>
  <tr>
    <td width="50%"><img src="docs/compras.png" alt="Compras com as etapas Pagamento, Chegada e Concluídas"><br><sub><b>Compras:</b> as etapas Pagamento, Chegada e Concluídas, com busca e filtros.</sub></td>
    <td width="50%"><img src="docs/grupo.png" alt="Janela de um grupo com os fretes e os cards comprados juntos"><br><sub><b>Grupo:</b> fretes e taxa uma vez só, registrar ou trazer cards e tirar do grupo.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/binder.png" alt="Binder no computador com pastas e grade de fotos"><br><sub><b>Binder:</b> pastas ao lado, busca, filtro por artista e a grade só com as fotos.</sub></td>
    <td width="50%"><img src="docs/wishlist.png" alt="Wishlist com pastas e os cards desejados"><br><sub><b>Wishlist:</b> os cards que você quer ter, separados por pasta.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/financeiro.png" alt="Financeiro com a divisão do gasto e o gráfico dos últimos 12 meses"><br><sub><b>Financeiro:</b> para onde vai o dinheiro e o gasto dos últimos 12 meses.</sub></td>
    <td width="50%"><img src="docs/cadastro-compra.png" alt="Janela de registrar compra"><br><sub><b>Registrar compra:</b> categoria, grupo, data da compra, pasta no Binder e os dados de cada card.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/perfil.png" alt="Perfil com foto, @username, seguidores e o Binder em carrossel"><br><sub><b>Perfil:</b> foto, @username, seguidores, grupos favoritos e o Binder e a Wishlist em carrossel.</sub></td>
    <td width="50%"><img src="docs/perfil-outro.png" alt="Perfil de outra colecionadora com o botão Seguindo"><br><sub><b>Perfil de outra pessoa:</b> o Binder e a Wishlist que ela deixou visíveis, e o botão Seguir.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/colecionadores.png" alt="Busca de colecionadores por grupo favorito"><br><sub><b>Colecionadores:</b> busca por @username, nome ou grupo favorito, direto na barra do topo.</sub></td>
    <td width="50%"><img src="docs/avisos.png" alt="Avisos de novos seguidores com Seguir de volta"><br><sub><b>Avisos:</b> quem começou a seguir você, com "Seguir de volta".</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/entrar.png" alt="Tela de entrar com o campo E-mail ou usuário"><br><sub><b>Entrar:</b> com o e-mail ou com o @usuário.</sub></td>
    <td width="50%"><img src="docs/configuracoes.png" alt="Configurações com Sair da conta, Baixar meus dados e Excluir minha conta"><br><sub><b>Configurações:</b> sair, baixar todos os seus dados numa planilha ou excluir a conta.</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/celular-criar-conta.png" alt="Criar conta no celular, com o @usuário livre" width="24%">&nbsp;<img src="docs/celular-compras.png" alt="Compras no celular, na etapa Chegada" width="24%">&nbsp;<img src="docs/celular-binder.png" alt="Binder no celular" width="24%">&nbsp;<img src="docs/celular-perfil.png" alt="Perfil no celular" width="24%"><br><sub><b>Celular:</b> criar conta já com o @usuário, a Chegada, o Binder e o perfil.</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/celular-wishlist.png" alt="Wishlist no celular" width="24%">&nbsp;<img src="docs/celular-financeiro.png" alt="Financeiro no celular" width="24%">&nbsp;<img src="docs/celular-grupo.png" alt="Janela de um grupo no celular" width="24%">&nbsp;<img src="docs/celular-menu-novo.png" alt="Botão + aberto no celular" width="24%"><br><sub>A Wishlist, o Financeiro, um grupo e o botão + com as opções de cadastro.</sub></td>
  </tr>
</table>

<sub>Telas com dados de exemplo.</sub>

## Arquitetura

O site é estático e não fala direto com o banco: tudo passa por uma API própria em Java. O Supabase cuida do login, do PostgreSQL e do armazenamento das fotos.

```mermaid
flowchart LR
    S["Site<br>HTML, CSS e JS<br>(GitHub Pages)"]
    API["API Java 21 + Spring Boot<br>(Render, Docker)"]
    subgraph Supabase
        AUTH[Auth<br>login]
        DB[(PostgreSQL<br>RLS)]
        ST[Storage<br>fotos privadas]
    end
    S -- "login" --> AUTH
    S -- "REST + token do login" --> API
    API -- "confere o token<br>(chaves públicas)" --> AUTH
    API -- "JPA / JDBC<br>usuário pop_api" --> DB
    API -- "links e envios assinados<br>(chave secreta)" --> ST
    S -. "arquivo da foto<br>(envio assinado)" .-> ST
```

- **Login:** o site entra pelo Supabase Auth e manda o token em cada chamada. A API confere a assinatura e a validade, e o dono dos dados vem sempre do token.
- **Entrar com @usuário:** o e-mail vai direto ao Supabase; o @usuário vai para a API, que acha o e-mail da conta, confere a senha no Supabase e devolve só os tokens de login.
- **Regras na API:** cadastro e edição de cards, grupos e pastas com validação campo a campo, cálculo do Financeiro, perfis, seguidores e avisos, e quem pode ver cada foto.
- **Banco:** a API entra como `pop_api`, um usuário que só lê e grava as tabelas do app. O site não tem acesso direto a nenhuma tabela ou função.
- **Fotos:** o bucket é privado. A API escolhe o caminho de cada foto e entrega links que valem por pouco tempo; o arquivo vai do site direto ao Storage, sem passar pela API.
- **Páginas e cache:** a pesquisa de colecionadores e o Binder e a Wishlist de outras pessoas chegam em partes, e cada leitura da API sai com uma ETag: se nada mudou, o navegador usa a cópia que já tem (resposta 304, sem corpo).
- **Sempre gratuito:** Supabase, Render e GitHub Pages nos planos grátis. Um agendamento do GitHub Actions chama a API e o site a cada 10 minutos: mantém a API acordada e, se algo cair, abre uma issue "Fora do ar", que chega por e-mail.

Detalhes da API, das rotas e dos testes em [`backend/README.md`](backend/README.md). A documentação interativa (Swagger) fica em https://pop-collection-api.onrender.com/swagger-ui.html.

## Tecnologias

| Parte | Tecnologia |
| --- | --- |
| Site | HTML, CSS e JavaScript puros (módulos ES), sem etapa de build; fonte Inter Tight (Google Fonts) |
| API | Java 21, Spring Boot 4 (Web MVC, Security com OAuth2 Resource Server, Data JPA), springdoc-openapi |
| Testes | JUnit 5, MockMvc e Testcontainers (PostgreSQL de verdade em Docker), cobertura com JaCoCo (mínimo de 90% das linhas no CI), testes do site no navegador com Playwright (computador e celular) no CI; as contas do site testadas com `node --test` |
| Hospedagem | Site no GitHub Pages; API no Render (Docker, plano gratuito) |
| Contas, banco e fotos | [Supabase](https://supabase.com) (Auth, PostgreSQL e Storage), na região São Paulo |

## Banco de dados

O banco fica no Supabase (PostgreSQL). Para montar do zero, rode no SQL Editor, nesta ordem:

1. [`supabase/schema.sql`](supabase/schema.sql): tabelas, segurança e bucket de fotos. Ele já tira o acesso direto do site, para que tudo passe pela API, e pode ser rodado de novo sem apagar dados nem reabrir esse acesso.
2. [`supabase/api-usuario-pop_api.sql`](supabase/api-usuario-pop_api.sql): o usuário `pop_api` da API.

| Tabela | O que guarda |
| --- | --- |
| `cards` | Cada photocard. A coluna `kind` diz o tipo: `compra`, `binder` ou `wishlist`. Compras têm valores, pagamento e chegada; Binder e Wishlist só têm foto, nome e grupo (uma regra do banco impede valores neles). |
| `card_groups` | Os grupos, com os fretes e a taxa que valem para vários cards |
| `folders` | As pastas do Binder e da Wishlist (`scope`) |
| `stats` | O valor das coleções apagadas em versões antigas, que continua no total |
| `profiles` | O perfil de cada pessoa: @username, nome, foto, grupos favoritos e quem pode ver o Binder e a Wishlist |
| `follows` | Quem segue quem |
| `notifications` | Os avisos de novos seguidores (os com mais de 90 dias são apagados) |

Os totais do app somam só os cards com `kind = 'compra'`.

## Segurança

- O site não acessa tabelas, funções nem fotos direto: a chave pública do [`config.js`](config.js) só serve para o login.
- A API usa o dono vindo do token de login em todas as consultas, e cada rota só mexe nos dados da própria pessoa.
- Quem visita um perfil recebe só foto, nome, grupo e pasta dos cards visíveis, nunca valores, vendedor ou compras.
- O bucket de fotos é privado, e as fotos são exibidas por links temporários que a API só entrega para quem pode ver.
- O RLS continua ligado em todas as tabelas, sem nenhuma regra para o site: mesmo uma permissão dada por engano não mostraria nenhuma linha.
- A API recusa chamadas acima de 1 MB e registra os eventos de segurança (conta excluída, limite estourado, token inválido) no log, sem dados pessoais.
- A API limita quantas chamadas cada conta (e cada IP, sem login) pode fazer por minuto, e responde 429 com o tempo de espera quando passa disso.
- No login por @usuário, cada IP tem 10 tentativas por minuto, e 5 senhas erradas travam aquele @usuário por 15 minutos. Um @usuário que não existe recebe a mesma resposta que uma senha errada, para ninguém descobrir quem tem conta.
- O site tem uma Content-Security-Policy: o navegador só carrega scripts do próprio site e do CDN do supabase-js (com `integrity`), e só conversa com a API e com o Supabase. Um script injetado ou um endereço estranho é bloqueado. Os testes conferem a regra ([`testes/seguranca.test.mjs`](testes/seguranca.test.mjs)) e falham se algo do site for bloqueado por ela.
- O CodeQL procura falhas no Java e no JavaScript a cada mudança, e o Dependabot abre PRs para atualizar as bibliotecas toda semana (e na hora, se alguma tiver falha de segurança).
- O site não abre dentro de um iframe de outro site (contra o golpe do "clique escondido"), e os formulários com senha nunca põem nada no endereço da página.
- Senhas e chaves secretas ficam em variáveis de ambiente (arquivo `.env` local e painel do Render), **nunca** no repositório.

### Se uma chave vazar

Troque primeiro, investigue depois. Apagar o arquivo ou o commit não basta: quem viu a chave continua com ela. Para cada caso, o mesmo caminho: gerar a nova, colocar no Render, conferir, e só então desligar a antiga.

**Chave secreta do Supabase (`SUPABASE_SECRET_KEY`, começa com `sb_secret_`)**, que dá acesso total ao projeto:
1. Supabase → Project Settings → API Keys → Secret keys → **New secret key**.
2. Render → `pop-collection-api` → Environment → `SUPABASE_SECRET_KEY` → cole a nova → **Save, rebuild, and deploy**.
3. Confira: abra o app e veja se as fotos aparecem (os links das fotos usam essa chave).
4. Volte em API Keys e apague a chave antiga.
5. Se ela estava no `backend/.env` do computador, troque lá também.

**Senha do banco (`DB_PASSWORD`, usuário `pop_api`)**:
1. Supabase → SQL Editor: `alter role pop_api with password 'senha-nova-bem-longa';`
2. Render → Environment → `DB_PASSWORD` → cole a nova → **Save, rebuild, and deploy**.
3. Confira: `https://pop-collection-api.onrender.com/actuator/health` deve responder `"status":"UP"`.
4. Troque também no `backend/.env` do computador.

**Senha do banco `postgres` (dono do projeto)**: Supabase → Project Settings → Database → **Reset database password**. A API não usa essa senha, então nada mais muda.

**Chave pública do site (`config.js`)**: ela é pública de propósito e só serve para o login (o RLS e a API protegem os dados), então vazar não é um problema. Se alguém abusar dela (muitos cadastros falsos, por exemplo), crie uma *publishable key* nova em API Keys, troque no `config.js` e desligue a antiga.

**Uma conta de login vazou**: Supabase → Authentication → Users → a conta → **Send password recovery**.

Para ver se houve abuso, use os Logs do Render e pesquise `SEGURANCA`. O painel do Supabase também tem os logs de Auth e do banco.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| [`index.html`](index.html) | Telas de login e do app (Início, Compras, Binder, Wishlist, Financeiro, Perfil e Colecionadores) e as janelas de cadastro, grupos, pastas, detalhes, perfil e avisos |
| [`style.css`](style.css) | Visual escuro em roxo, com estrelas, plano e de alto contraste |
| [`js/`](js) | O app, dividido por assunto: `api.js` (chamadas à API), `estado.js` (o que as telas compartilham), `contas.js` (regras de dinheiro), `fotos.js`, `offline.js` (a cópia para usar sem internet), e um arquivo por tela (`compras.js`, `binder.js`, `financeiro.js`, `perfil.js`...). Começa em `main.js` |
| [`testes/`](testes) | Casos das contas de dinheiro em `casos-financeiro.json`, testados no site (`node --test "testes/*.test.mjs"`) e na API, para as duas darem sempre o mesmo resultado |
| [`testes/e2e/`](testes/e2e) | Testes do site no navegador com Playwright (compra, grupo, pasta com foto e seguir), no computador e no celular, contra a API e um PostgreSQL de verdade (veja o [README](testes/e2e/README.md)) |
| [`sw.js`](sw.js) | Service worker: guarda os arquivos do site e as fotos já vistas para o app abrir sem internet |
| [`config.js`](config.js) | Endereço da API e URL e chave pública do Supabase (só para o login) |
| [`backend/`](backend) | A API em Java + Spring Boot, com os testes e o Dockerfile (veja o [README da API](backend/README.md)) |
| [`render.yaml`](render.yaml) | Como o Render publica a API |
| [`icons/`](icons) e [`manifest.webmanifest`](manifest.webmanifest) | Logo, ícone da aba e ícone para instalar o site como app |
| [`supabase/`](supabase) | Tabelas, segurança e o usuário da API (veja [Banco de dados](#banco-de-dados)) |

## Rodar no computador

```bash
git clone https://github.com/renokkj/pop-collection.git
cd pop-collection
python3 -m http.server 8000
```

Depois, abra http://localhost:8000. O site usa a API publicada; para rodar a API no computador, veja o [README da API](backend/README.md).
