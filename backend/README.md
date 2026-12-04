# Pop Collection API

API do [Pop Collection](../README.md) em **Java 21 + Spring Boot**. Ela concentra as regras do app (cards, grupos, pastas, financeiro, fotos, perfis e quem vê o quê) e usa o mesmo banco PostgreSQL do Supabase.

> Todo o acesso do site aos dados passa por esta API. O site só fala direto com o Supabase para o login e para mandar o arquivo de cada foto com o envio assinado que a API entrega. O acesso direto às tabelas fica fechado pelo próprio `supabase/schema.sql`, e os testes conferem isso (inclusive rodando o schema de novo).

## Stack

| Parte | Ferramenta |
| --- | --- |
| Linguagem | Java 21 |
| Framework | Spring Boot 4 (Spring Web MVC, Validation, Actuator) |
| Login | Spring Security (OAuth2 Resource Server) conferindo o token do Supabase Auth |
| Banco | Spring Data JPA + PostgreSQL do Supabase (a estrutura fica no `supabase/schema.sql`) |
| Documentação | springdoc-openapi (Swagger UI) |
| Testes | JUnit 5, MockMvc, Testcontainers (Postgres de verdade), JaCoCo |
| Build | Maven (com Maven Wrapper) |
| Container | Docker |
| CI | GitHub Actions |

## Como rodar no computador

Precisa do **Java 21** instalado (no Mac: `brew install --cask temurin@21`). O Maven vem junto, pelo `mvnw`.

Antes da primeira vez:

1. Rode o arquivo [`supabase/api-usuario-pop_api.sql`](../supabase/api-usuario-pop_api.sql) no SQL Editor do Supabase, trocando a senha.
2. Copie `backend/.env.example` para `backend/.env` e preencha (o `.env` nunca vai para o GitHub).

```bash
cd backend
./mvnw spring-boot:run
```

Depois abra:

- http://localhost:8080/api/status: nome, versão e horário da API
- http://localhost:8080/api/me: a conta logada (precisa do token de login)
- http://localhost:8080/api/colecao: cards, grupos e pastas da conta, numa chamada só (precisa do token)
- http://localhost:8080/actuator/health: se a API está de pé
- http://localhost:8080/swagger-ui.html: todos os endpoints, com botão para testar

## Testes

```bash
./mvnw verify
```

Os testes de banco sobem um PostgreSQL de verdade com o Testcontainers, então o **Docker** precisa estar aberto (Docker Desktop é gratuito para uso pessoal). Eles rodam o `supabase/schema.sql` do app e o `supabase/api-usuario-pop_api.sql`, e conferem o que o usuário `pop_api` pode e não pode ver.

O relatório de cobertura (JaCoCo) fica em `target/site/jacoco/index.html`. O `verify` falha se a cobertura cair abaixo de **90% das linhas** ou **75% dos ramos** (cada lado de um `if`).

No GitHub, cada execução do workflow **Backend** mostra a tabela de cobertura por pacote no resumo e guarda o relatório completo como anexo (`cobertura-jacoco`). Depois de cada mudança na `main`, o selo do README é atualizado pelo arquivo `cobertura.json` da branch `selos`.

## Docker

```bash
docker build -t pop-collection-api .
docker run -p 8080:8080 --env-file .env pop-collection-api
```

A publicação no Render (plano gratuito) está descrita no [`render.yaml`](../render.yaml).

## Configuração

| Variável | Para quê | Padrão |
| --- | --- | --- |
| `PORT` | Porta do servidor | `8080` |
| `DB_URL` | Endereço do banco (Session pooler do Supabase, formato `jdbc:postgresql://...`) | obrigatório |
| `DB_USER` | `pop_api.<id do projeto>` | obrigatório |
| `DB_PASSWORD` | Senha escolhida no `api-usuario-pop_api.sql` | obrigatório |
| `SUPABASE_URL` | Endereço do projeto Supabase (público) | o do app |
| `SUPABASE_JWT_SECRET` | Só para projetos com a chave antiga "JWT Secret" | vazio |
| `SUPABASE_SECRET_KEY` | Chave secreta do projeto (`sb_secret_...`), para a API cuidar das fotos no Storage e para o login pelo @username. Sem ela, essas rotas respondem 503 | vazio |
| `POP_CORS_ALLOWED_ORIGINS` | Sites que podem chamar a API, separados por vírgula | GitHub Pages do app e `localhost:5500` |
| `POP_LIMITE_POR_MINUTO` | Chamadas por minuto de cada conta logada | `180` |
| `POP_LIMITE_GRAVACOES` | Gravações (POST, PUT, PATCH, DELETE) por minuto de cada conta, sem contar fotos | `60` |
| `POP_LIMITE_FOTOS` | Envios de foto por minuto de cada conta | `60` |
| `POP_SWAGGER` | `false` esconde o Swagger e o `/v3/api-docs` | `true` |
| `POP_LIMITE_PUBLICO` | Chamadas sem login (status, saúde, Swagger) por minuto de cada IP | `60` |

### Tamanho das chamadas e log de segurança

Nenhuma chamada pode trazer mais que 1 MB (um cadastro de 30 cards tem uns 15 KB). Acima disso, a API responde `413` com "Os dados enviados são grandes demais." ([`TamanhoMaximo`](src/main/java/com/popcollection/api/config/TamanhoMaximo.java)).

Eventos de segurança viram linhas `SEGURANCA evento=...` no log do Render ([`LogDeSeguranca`](src/main/java/com/popcollection/api/common/LogDeSeguranca.java)): `conta-excluida`, `limite` (a primeira recusa do minuto), `token-invalido` e `pedido-grande`. Só vai o id da conta ou o IP, nunca e-mail, senha ou token, e no máximo 60 linhas por minuto, para um ataque não encher o log. Para ver, use Logs no painel do Render e pesquise "SEGURANCA".

### Limite de chamadas

Quem passa do limite recebe `429 Too Many Requests`, com o cabeçalho `Retry-After` (segundos até poder tentar de novo) e a mensagem "Muitas chamadas seguidas. Espere alguns segundos e tente de novo.". A conta é feita por minuto do relógio, na memória da própria API ([`LimiteDeChamadas`](src/main/java/com/popcollection/api/config/LimiteDeChamadas.java)), logo depois do login: com token, pela conta; sem token, pelo IP (o `CF-Connecting-IP` que o Cloudflare do Render põe, que quem chama não consegue inventar). Os valores folgam bem o uso normal (cadastrar um grupo com 30 cards e fotos usa 31 envios de foto e 2 gravações) e só barram scripts e repetições sem fim.

Senhas e chaves nunca entram no repositório: ficam em variáveis de ambiente.

## Organização do código

O código fica separado por assunto, e dentro de cada assunto pelas camadas `Controller` → `Service` → `Repository`.

```
src/main/java/com/popcollection/api/
├── config/    segurança, limite de chamadas, CORS, cache (ETag), Swagger, relógio
├── common/    erros, páginas, leitura e validação dos campos enviados
├── auth/      regras do token do Supabase, usuário logado, exclusão da conta e login pelo @username no Auth
├── entrada/   /api/publico/entrar (login pelo @username, sem login) e /api/publico/usuario-disponivel (cadastro)
├── card/      /api/cards: cadastrar (um ou vários), editar, editar em lote, apagar (um ou vários)
├── group/     /api/grupos: grupos de compra e quais cards estão em cada um
├── folder/    /api/pastas: pastas do Binder e da Wishlist
├── colecao/   GET /api/colecao: tudo o que o site precisa para abrir
├── foto/      /api/fotos: envio assinado, links para ver e limpeza do Storage
├── finance/   GET /api/financeiro/resumo
├── stats/     total das coleções apagadas antes
├── profile/   /api/perfil (o meu), /api/perfis (pesquisa e perfil de alguém, em páginas), /api/seguindo e /api/avisos
├── me/        GET /api/me, GET /api/me/dados.csv (planilha) e DELETE /api/me (excluir a conta)
└── status/    GET /api/status
```

## Login e banco

- **Login:** o site continua entrando pelo Supabase Auth. Em cada chamada, manda `Authorization: Bearer <token>`. A API confere a assinatura com as chaves públicas do Supabase, o emissor, a validade e se é login de uma pessoa (`aud = authenticated`). A chave `anon` do site é recusada.
- **Banco:** a API entra como `pop_api`, que só lê e grava as tabelas do app. Contas (`auth`) e as tabelas internas do Storage ficam de fora. O dono dos dados vem sempre do token, nunca do que o site envia.
- **Campos:** cards, grupos e pastas usam os mesmos nomes de campo da tabela (`name`, `price`, `group_id`...). Só os campos da lista de cada tipo são aceitos (`user_id` e `id`, por exemplo, são recusados), com as mesmas regras do banco: tamanho dos textos, valores em reais, card de Binder e Wishlist sem valores, foto só na pasta da própria pessoa, grupo e pasta só da própria pessoa.
- **Fotos:** o bucket `photocards` continua privado e só a API tem a chave secreta. Para enviar, o site pede um lugar em `POST /api/fotos/envio` (a API escolhe o caminho dentro da pasta da pessoa) e manda o arquivo direto ao Storage com o token recebido, sem passar o arquivo pela API. Para mostrar, pede `POST /api/fotos/links`, que só devolve links das fotos que a pessoa pode ver: as dela, fotos de perfil e as do Binder ou da Wishlist de quem deixou aquela parte do perfil em "Todos". Quando um card é apagado ou uma foto ou capa é trocada, a API apaga do Storage a foto antiga depois que o banco confirma, se ela não for usada em mais nenhum lugar.
- **Perfis:** quem visita um perfil só recebe foto, nome, grupo e pasta de cada card do Binder ou da Wishlist, e só se a pessoa deixou aquela parte em "Todos". Valores, vendedor, pedidos e datas nunca saem. As consultas (`PerfilConsultas`) aplicam essas regras com quem pergunta vindo do token. Seguir alguém cria o aviso pelo próprio banco (trigger `follows_notify`).
- **Páginas:** a pesquisa de colecionadores (`GET /api/perfis?busca=…&pagina=0`) vem de 20 em 20, e o Binder e a Wishlist de outra pessoa vêm de 120 em 120 cards (a primeira página junto com o perfil, o resto em `GET /api/perfis/{username}/cards?parte=binder&pagina=1`). Cada página diz em `tem_mais` se existe a próxima. A sua própria coleção continua vindo inteira em `GET /api/colecao`, porque o site soma os totais e filtra os cards na hora.
- **Cache:** toda leitura da API sai com uma ETag (impressão digital do conteúdo) e `Cache-Control: private, no-cache`. Quando nada mudou, o navegador recebe `304 Not Modified` sem corpo e usa a cópia que já tem; quando algo muda, a ETag muda junto, então nunca aparece dado velho. "private" impede que caches no meio do caminho guardem a resposta. Gravações saem com `no-store`, e respostas JSON grandes vão compactadas (gzip).
- **Seus dados (LGPD):** `GET /api/me/dados.csv` devolve uma planilha com todos os cards e grupos da pessoa, no formato do Excel em português (`;`, vírgula nos centavos e marca BOM para os acentos). Textos que começam com `=`, `+`, `-` ou `@` ganham um `'` na frente, para o Excel não executar um nome de card como fórmula. `DELETE /api/me` com `{"confirmacao": "EXCLUIR"}` exclui a conta: a API lista as fotos da pessoa no Storage, pede ao Auth do Supabase para apagar a conta (com a chave secreta), e o banco apaga cards, grupos, pastas, perfil, seguidores e avisos sozinho (`on delete cascade`). Por último, apaga as fotos.
- **API acordada e monitorada:** o plano gratuito do Render dorme depois de 15 minutos sem uso. O workflow `.github/workflows/monitorar.yml` chama `/actuator/health` (que confere também o banco) e o site a cada 10 minutos. Se algum não responder, ele abre uma issue "Fora do ar" e o GitHub avisa por e-mail; quando tudo volta, ele comenta e fecha a issue.
