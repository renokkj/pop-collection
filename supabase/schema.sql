-- Pop Collection — estrutura do banco no Supabase
-- Cole este arquivo inteiro no SQL Editor do seu projeto Supabase e clique em "Run".
-- Pode rodar de novo sem problema: ele não duplica nada.

-- 1) Tabela de photocards (cada linha pertence a um usuário)
create table if not exists public.cards (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 120),
  seller        text check (char_length(seller) <= 80),
  price         numeric(10,2) not null default 0 check (price >= 0),
  shipping      numeric(10,2) not null default 0 check (shipping >= 0),
  paid_price    boolean not null default false,
  paid_shipping boolean not null default false,
  arrived       boolean not null default false,
  arrived_at    timestamptz,
  image_path    text,
  created_at    timestamptz not null default now()
);
create index if not exists cards_user_idx on public.cards (user_id, created_at desc);

-- 1b) Categorias de compra: Individual ou CEG, Nacional ou Internacional.
--     shipping            = frete da GOM até você (todas as categorias)
--     shipping_to_gom     = frete até a GOM (Individual Internacional e CEG); na CEG, só a sua parte
--     import_tax          = taxa de importação, opcional (Internacional); na CEG, só a sua parte
--     Cards antigos ficam como Individual Nacional.
alter table public.cards
  add column if not exists purchase_type        text not null default 'individual',
  add column if not exists origin               text not null default 'nacional',
  add column if not exists shipping_to_gom      numeric(10,2) not null default 0,
  add column if not exists import_tax           numeric(10,2) not null default 0,
  add column if not exists paid_shipping_to_gom boolean not null default false,
  add column if not exists paid_tax             boolean not null default false;
alter table public.cards
  drop constraint if exists cards_purchase_type_check,
  add constraint cards_purchase_type_check check (purchase_type in ('individual', 'ceg')),
  drop constraint if exists cards_origin_check,
  add constraint cards_origin_check check (origin in ('nacional', 'internacional')),
  drop constraint if exists cards_extra_values_check,
  add constraint cards_extra_values_check check (shipping_to_gom >= 0 and import_tax >= 0);

-- 1b2) Presente: card sem custo nenhum, que vai direto para a Chegada.
alter table public.cards add column if not exists gift boolean not null default false;

-- 1c) Grupos: vários cards da mesma compra.
--     Os fretes e a taxa ficam no grupo e contam uma vez só, não importa quantos cards ele tenha.
--     Num card com grupo, valem só o preço e o "preço pago" do card; os fretes próprios dele
--     ficam guardados (voltam a contar se ele sair do grupo).
--     Apagar um grupo não apaga os cards: eles só ficam sem grupo.
--     Cards antigos continuam sem grupo, com os próprios fretes.
create table if not exists public.card_groups (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name                 text not null check (char_length(name) between 1 and 80),
  purchase_type        text not null default 'individual' check (purchase_type in ('individual', 'ceg')),
  origin               text not null default 'nacional' check (origin in ('nacional', 'internacional')),
  shipping             numeric(10,2) not null default 0 check (shipping >= 0),
  shipping_to_gom      numeric(10,2) not null default 0 check (shipping_to_gom >= 0),
  import_tax           numeric(10,2) not null default 0 check (import_tax >= 0),
  paid_shipping        boolean not null default false,
  paid_shipping_to_gom boolean not null default false,
  paid_tax             boolean not null default false,
  created_at           timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists card_groups_user_idx on public.card_groups (user_id, created_at desc);

-- o card só pode entrar num grupo do mesmo dono; apagar o grupo só tira o card dele
alter table public.cards add column if not exists group_id uuid;
alter table public.cards
  drop constraint if exists cards_group_fk,
  add constraint cards_group_fk foreign key (group_id, user_id)
    references public.card_groups (id, user_id) on delete set null (group_id);
create index if not exists cards_group_idx on public.cards (group_id);

-- 1d) Binder e Wishlist (2026-11).
--     kind = modalidade do card: 'compra' (tem valores e entra nos totais), 'binder' (card que você
--     já tem, sem valores) ou 'wishlist' (card que você quer). Cards antigos ficam como compra.
--     A situação continua calculada pelo app: wishlist = desejado; binder = na coleção;
--     compra = Pagamento, Chegada ou na coleção (pelo "Chegou").
--     wished_at    = quando entrou na Wishlist (fica guardado depois que o card é adquirido)
--     artist       = grupo de K-pop (aespa, TWICE…); cards antigos ficam sem
--     purchased_on = data da compra; cards antigos recebem a data em que foram cadastrados
--     expected_on  = previsão de chegada, opcional
--     folder_id    = pasta do Binder ou da Wishlist
--     in_binder    = false quando a pessoa tira o card do Binder mas quer manter a compra
alter table public.cards
  add column if not exists kind         text not null default 'compra',
  add column if not exists wished_at    timestamptz,
  add column if not exists artist       text,
  add column if not exists purchased_on date,
  add column if not exists expected_on  date,
  add column if not exists folder_id    uuid,
  add column if not exists in_binder    boolean not null default true;
update public.cards
   set purchased_on = (created_at at time zone 'America/Sao_Paulo')::date
 where purchased_on is null and kind = 'compra';
alter table public.cards alter column purchased_on set default current_date;
alter table public.cards
  drop constraint if exists cards_kind_check,
  add constraint cards_kind_check check (kind in ('compra', 'binder', 'wishlist')),
  drop constraint if exists cards_artist_check,
  add constraint cards_artist_check check (artist is null or char_length(artist) <= 60),
  -- card de Binder ou Wishlist nunca tem valores nem pedido: não mexe nos totais
  drop constraint if exists cards_no_money_check,
  add constraint cards_no_money_check check (
    kind = 'compra' or (price = 0 and shipping = 0 and shipping_to_gom = 0 and import_tax = 0 and group_id is null));
create index if not exists cards_kind_idx on public.cards (user_id, kind);

-- pastas: cada uma é do Binder ou da Wishlist; apagar a pasta só deixa os cards sem pasta
create table if not exists public.folders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  scope      text not null default 'binder' check (scope in ('binder', 'wishlist')),
  name       text not null check (char_length(name) between 1 and 60),
  cover_path text,
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists folders_user_idx on public.folders (user_id, scope, position);
alter table public.cards
  drop constraint if exists cards_folder_fk,
  add constraint cards_folder_fk foreign key (folder_id, user_id)
    references public.folders (id, user_id) on delete set null (folder_id);
create index if not exists cards_folder_idx on public.cards (folder_id);

-- 1e) Perfis (2026-11): cada conta tem um perfil com @username único.
--     O perfil mostra só o que é da coleção: nunca valores, vendedor, pedidos ou datas de compra.
--     username            = de 3 a 20 caracteres: letras minúsculas, números, ponto e sublinhado
--     binder_visibility   = quem vê o Binder no perfil: 'todos' ou 'so_eu'
--     wishlist_visibility = o mesmo para a Wishlist
--     avatar_path         = foto de perfil, sempre na pasta <conta>/perfil/ do próprio dono
create table if not exists public.profiles (
  id                  uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  username            text not null,
  display_name        text not null,
  avatar_path         text,
  favorite_groups     text[] not null default '{}',
  binder_visibility   text not null default 'todos',
  wishlist_visibility text not null default 'todos',
  created_at          timestamptz not null default now()
);
alter table public.profiles
  drop constraint if exists profiles_username_check,
  add constraint profiles_username_check check (
    username ~ '^[a-z0-9._]{3,20}$'
    and username !~ '^[.]|[.]$|[.][.]'
    and username not in ('admin', 'administrador', 'suporte', 'support', 'popcollection', 'pop.collection', 'pop_collection', 'perfil', 'busca', 'colecionadores', 'null', 'undefined')),
  drop constraint if exists profiles_display_name_check,
  add constraint profiles_display_name_check check (char_length(btrim(display_name)) between 1 and 40),
  drop constraint if exists profiles_groups_check,
  add constraint profiles_groups_check check (cardinality(favorite_groups) <= 5 and char_length(array_to_string(favorite_groups, ',')) <= 310),
  drop constraint if exists profiles_avatar_check,
  add constraint profiles_avatar_check check (avatar_path is null or avatar_path like id::text || '/perfil/%'),
  drop constraint if exists profiles_visibility_check,
  add constraint profiles_visibility_check check (
    binder_visibility in ('todos', 'so_eu') and wishlist_visibility in ('todos', 'so_eu'));
create unique index if not exists profiles_username_key on public.profiles (lower(username));

-- 1f) Seguidores: "A segue B". Não precisa ser recíproco; ninguém segue a si mesmo nem duas vezes.
create table if not exists public.follows (
  follower_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_not_self check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows (following_id, created_at desc);

-- 1g) Avisos (2026-11): por enquanto, só "começou a seguir você".
--     O banco cria o aviso sozinho quando alguém segue; ninguém consegue criar aviso para outra pessoa.
--     Seguir, deixar de seguir e seguir de novo não repete o aviso: o antigo volta para o topo.
--     Avisos com mais de 90 dias são apagados.
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  actor_id   uuid not null references public.profiles (id) on delete cascade,
  type       text not null check (type in ('novo_seguidor')),
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  unique (user_id, actor_id, type)
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

create or replace function public.notify_new_follower()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into notifications (user_id, actor_id, type)
  values (new.following_id, new.follower_id, 'novo_seguidor')
  on conflict (user_id, actor_id, type) do update set created_at = now(), read_at = null;
  delete from notifications where user_id = new.following_id and created_at < now() - interval '90 days';
  return new;
end;
$$;
revoke all on function public.notify_new_follower() from public, anon, authenticated;
drop trigger if exists follows_notify on public.follows;
create trigger follows_notify after insert on public.follows
  for each row execute function public.notify_new_follower();

-- 2) Total já gasto com coleções apagadas (para o "total gasto" não zerar)
create table if not exists public.stats (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  archived_total numeric(12,2) not null default 0,
  archived_count integer not null default 0
);

-- 3) Segurança: só a API acessa o banco
--    O site fala com o Supabase só para o login e para mandar o arquivo de cada foto com o envio
--    assinado que a API entrega. Tabelas e fotos passam pela API Java, que entra como pop_api
--    (ver api-usuario-pop_api.sql) e confere o dono de cada registro pelo token de login.
--    RLS ligado e sem nenhuma regra para o site: mesmo que alguém consiga uma permissão por engano,
--    nenhuma linha aparece. Rodar este arquivo de novo nunca reabre o acesso direto.
alter table public.cards enable row level security;
alter table public.stats enable row level security;
alter table public.card_groups enable row level security;
alter table public.folders enable row level security;
alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;

-- o Supabase dá acesso às tabelas novas para a chave pública do site (anon) e para as contas
-- logadas (authenticated); aqui esse acesso é tirado
revoke all on table public.cards, public.card_groups, public.folders, public.stats,
                    public.profiles, public.follows, public.notifications
  from anon, authenticated;

-- 4) Fotos: bucket privado. A API cria os links (para ver) e os envios assinados (para mandar),
--    e eles funcionam sem regras no storage; ninguém lista, lê ou apaga fotos direto.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photocards', 'photocards', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- 5) Login em duas etapas (2FA, 2026-12): o Supabase guarda os apps autenticadores de cada conta em
--    auth.mfa_factors. A API não lê nada de auth; ela só pergunta "esta conta ligou o 2FA?" por esta
--    função, para recusar quem entrou com a senha e ainda não digitou o código.
create or replace function public.conta_com_2fa(conta uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.mfa_factors f where f.user_id = conta and f.status = 'verified');
$$;
revoke all on function public.conta_com_2fa(uuid) from public, anon, authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'pop_api') then
    grant execute on function public.conta_com_2fa(uuid) to pop_api;
  end if;
end;
$$;
