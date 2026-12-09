<div align="center">

<img src="icons/icon-512.png" alt="" width="96">

# Pop Collection

Track the purchases, payments and shipping of your K-pop photocards, organize your Binder and Wishlist, and follow other collectors.

**English** · [Português](README.md)

[![Open the app](https://img.shields.io/badge/open_the_app-8a5cff?style=for-the-badge)](https://renokkj.github.io/pop-collection/)
[![Try the demo](https://img.shields.io/badge/try_the_demo-2b2140?style=for-the-badge)](https://renokkj.github.io/pop-collection/?demo)

[![API tests](https://github.com/renokkj/pop-collection/actions/workflows/backend.yml/badge.svg?branch=main)](https://github.com/renokkj/pop-collection/actions/workflows/backend.yml)
[![API coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/renokkj/pop-collection/selos/cobertura.json)](https://github.com/renokkj/pop-collection/actions/workflows/backend.yml)
[![Site tests](https://github.com/renokkj/pop-collection/actions/workflows/site.yml/badge.svg?branch=main)](https://github.com/renokkj/pop-collection/actions/workflows/site.yml)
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

<img src="docs/inicio-computador.png" alt="Pop Collection home screen on desktop" width="68%">&nbsp;
<img src="docs/inicio-celular.png" alt="Pop Collection home screen on mobile" width="24%">

<sub>Screenshots use sample data. The app's interface is in Brazilian Portuguese.</sub>

</div>

## About

I built Pop Collection to solve a problem of my own: keeping track of how much I had already paid, what was still due and which photocards were still on their way. Buying K-pop photocards often means paying in several parts (the card, domestic and international shipping, import tax) and sharing costs with other buyers in group orders, so a spreadsheet stopped being enough.

It then grew into the place for my collection (the **Binder**), the cards I want (the **Wishlist**) and public profiles to follow other collectors. It is the first project I designed from scratch, from the idea to a published app, and it has been rebuilt along the way as I learned: from a static site talking directly to the database to a static front end backed by its own Java API.

**Try it without an account:** the [demo mode](https://renokkj.github.io/pop-collection/?demo) loads the full app with sample data. Nothing leaves the browser, and reloading the page goes back to normal.

## Features

- **Purchases** go through three stages: *Payment* (something is still due), *Shipping* (paid, on its way) and *Done* (arrived). Each card can have up to four costs, and the total is calculated automatically.
- **Purchase categories:** individual or group order (CEG), domestic or international. The form only shows the shipping fees and import tax that apply to each category.
- **Groups:** cards bought together share their shipping and tax, which are counted only once.
- **Binder:** a photo grid of the collection, with folders. Every purchase that arrives is added automatically.
- **Wishlist:** the cards you want. "I got this card" turns it into a purchase or moves it to the Binder, without duplicating it.
- **Finance:** total spent on cards, shipping and taxes, the last 12 months as a bar chart, and spending per month and per category.
- **Community:** profiles with a chosen visibility for the Binder and Wishlist, search by @username, name or favorite group, followers and follow notifications. Prices and orders are never shown to other people.
- **Account:** sign in with email or @username, optional two-factor authentication (TOTP), password reset, export all data to a spreadsheet, and delete the account.
- **Installable and offline:** it is a PWA, and without internet it opens the last saved copy of the collection.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/compras.png" alt="Purchases with the Payment, Shipping and Done stages"><br><sub><b>Purchases:</b> the three stages, with search and filters.</sub></td>
    <td width="50%"><img src="docs/grupo.png" alt="A group with shared shipping and its cards"><br><sub><b>Group:</b> shipping and tax counted once for cards bought together.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/binder.png" alt="Binder on desktop with folders and a photo grid"><br><sub><b>Binder:</b> folders, search, artist filter and the photo grid.</sub></td>
    <td width="50%"><img src="docs/financeiro.png" alt="Finance with the spending breakdown and the last 12 months"><br><sub><b>Finance:</b> where the money goes, and the last 12 months.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/perfil.png" alt="Profile with photo, @username, followers and the Binder carousel"><br><sub><b>Profile:</b> followers, favorite groups, and the Binder and Wishlist as carousels.</sub></td>
    <td width="50%"><img src="docs/colecionadores.png" alt="Collector search by favorite group"><br><sub><b>Collectors:</b> search by @username, name or favorite group.</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/celular-compras.png" alt="Purchases on mobile" width="24%">&nbsp;<img src="docs/celular-binder.png" alt="Binder on mobile" width="24%">&nbsp;<img src="docs/celular-wishlist.png" alt="Wishlist on mobile" width="24%">&nbsp;<img src="docs/celular-perfil.png" alt="Profile on mobile" width="24%"><br><sub><b>Mobile:</b> Purchases, Binder, Wishlist and Profile.</sub></td>
  </tr>
</table>

## Architecture

The site is a static front end and never talks to the database directly: every read and write goes through a Java API. Supabase provides authentication, PostgreSQL and file storage.

```mermaid
flowchart LR
    S["Site<br>HTML, CSS and JS<br>(GitHub Pages)"]
    API["Java 21 + Spring Boot API<br>(Render, Docker)"]
    subgraph Supabase
        AUTH[Auth<br>sign-in, 2FA]
        DB[(PostgreSQL<br>RLS)]
        ST[Storage<br>private photos]
    end
    S -- "sign-in" --> AUTH
    S -- "REST + access token" --> API
    API -- "verifies the token<br>(public keys)" --> AUTH
    API -- "JPA / JDBC<br>pop_api role" --> DB
    API -- "signed URLs and uploads<br>(secret key)" --> ST
    S -. "photo file<br>(signed upload)" .-> ST
```

The API is organized by feature (`card`, `group`, `folder`, `finance`, `profile`, `foto`, `me`...), each with `Controller` → `Service` → `Repository` layers. Endpoints are documented with OpenAPI at [`/swagger-ui.html`](https://pop-collection-api.onrender.com/swagger-ui.html). More details in the [API README](backend/README.md) (in Portuguese).

## Technical decisions

**Why a separate Java API instead of calling Supabase from the browser.**
The first version of the app called Supabase directly from JavaScript, protected only by Row Level Security. It worked, but business rules (totals, validation, who can see which photo) were spread across the browser and SQL policies, and public profiles made the policies hard to reason about. I moved all of it into a Spring Boot API in seven incremental steps, keeping the app online the whole time. In the last step, direct table access from the site was revoked. RLS is still enabled on every table with no policies for the site, so even a permission granted by mistake would return no rows.

**Why keep Supabase.**
Supabase Auth already handled sign-up, email confirmation, password reset and TOTP, and its PostgreSQL and Storage are free. Rewriting authentication would add risk without adding value, so the API acts as an OAuth2 resource server: it verifies the Supabase JWT (signature against the public keys, issuer, expiry and `aud = authenticated`) and always takes the owner of the data from the token, never from the request body.

**A least-privilege database role.**
The API connects as `pop_api`, a role that can only read and write the app's tables. It cannot see the `auth` schema or Storage internals. Integration tests check what this role can and cannot do.

**Photos never pass through the API.**
The bucket is private. To upload, the API picks the path inside the user's folder and returns a signed upload URL, and the browser sends the file straight to Storage. To display, the API only returns short-lived signed URLs for photos the requester is allowed to see. This keeps the free-tier API light and the access rules in one place.

**No build step on the front end.**
The site is plain HTML, CSS and JavaScript using ES modules, served by GitHub Pages. For an app of this size, a framework and a bundler would add more tooling than they remove. The code is split by screen (`compras.js`, `binder.js`, `perfil.js`...) with shared modules for the API client, state and money calculations.

**One source of truth for money calculations.**
The same finance test cases ([`testes/casos-financeiro.json`](testes/casos-financeiro.json)) run against the JavaScript code with `node --test` and against the Java `CalculadoraFinanceira` with JUnit, so the site and the API always agree on every total.

**HTTP caching and pagination.**
Every API read returns an ETag with `Cache-Control: private, no-cache`. If nothing changed, the browser gets a `304 Not Modified` with no body. Collector search and other people's collections are paginated; the user's own collection comes in a single call because totals and filters are computed on the client.

**Running entirely on free tiers.**
Render's free plan puts the API to sleep after 15 minutes without traffic, and waking it takes over two minutes. GitHub's scheduled workflows turned out to be unreliable for keeping it awake (they ran about once a day), so a Supabase Cron job (`pg_cron` + `pg_net`) calls the health check every 10 minutes. The site also opens immediately with the last saved copy of the collection while the API responds, and a GitHub Actions workflow opens a "Fora do ar" ("Out of service") issue, which arrives by email, if the API or the site goes down.

**Demo mode without a backend.**
The demo replaces the API client with an in-memory implementation that serves real API responses captured from a seeded local database, with illustrations instead of photos. A test checks that the demo's finance numbers match the real API's.

## Security

- **Two-factor authentication (TOTP):** after the password, the site asks for the code. The API also enforces it: an `aal1` token from an account with 2FA enabled is rejected with `403` until the code is verified.
- **Rate limiting:** per account (and per IP without a token), with `429` and `Retry-After`. Sign-in by @username allows 10 attempts per minute per IP and locks the @username for 15 minutes after 5 wrong passwords. A nonexistent @username gets the same response as a wrong password, to prevent account enumeration.
- **Content-Security-Policy:** the browser only loads scripts from the site itself and the pinned supabase-js CDN build (with `integrity`), and only connects to the API and Supabase. A test checks the policy and fails if it blocks anything the site needs.
- **Hardening:** request bodies are limited to 1 MB, the site cannot be framed (clickjacking), CSV export escapes formula characters, and security events are logged without personal data.
- **Supply chain:** CodeQL scans the Java and JavaScript code on every change, and Dependabot opens weekly update PRs.
- **Secrets** live only in environment variables, and the Portuguese README has a [key rotation runbook](README.md#se-uma-chave-vazar).

## Testing and CI

| Layer | Tools | What it covers |
| --- | --- | --- |
| API | JUnit 5, MockMvc, Testcontainers | Real PostgreSQL in Docker running the production schema; ownership rules, profile visibility, pagination, ETags, 2FA, rate limits. JaCoCo fails the build below 90% line and 75% branch coverage |
| Site logic | `node --test` | Money calculations, demo data and the Content-Security-Policy |
| End to end | Playwright | Purchases, groups, folders with photos, following, 2FA sign-in and the demo, on desktop Chrome, Android, desktop Safari and iPhone, against the real API and PostgreSQL with a mock Supabase Auth |
| Accessibility | axe-core | WCAG 2.2 A and AA rules on the main screens, on desktop and mobile |
| Security | CodeQL, Dependabot | Static analysis and dependency updates |

Every pull request runs all of it in GitHub Actions.

## Tech stack

| Part | Technology |
| --- | --- |
| Front end | HTML, CSS and vanilla JavaScript (ES modules), service worker, Inter Tight font |
| API | Java 21, Spring Boot 4 (Web MVC, Security with OAuth2 Resource Server, Data JPA, Validation, Actuator), springdoc-openapi, Maven |
| Data | Supabase (Auth, PostgreSQL and Storage), São Paulo region |
| Hosting | GitHub Pages (site), Render with Docker (API) |
| CI | GitHub Actions |

## Run locally

```bash
git clone https://github.com/renokkj/pop-collection.git
cd pop-collection
python3 -m http.server 8000
```

Then open http://localhost:8000 (or http://localhost:8000/?demo for the demo). The site uses the published API; to run the API on your machine, see the [API README](backend/README.md).
