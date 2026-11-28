-- Pop Collection: só a API acessa o banco (etapa 7)
--
-- Desde a etapa 6, o site fala com o Supabase só para o login (Auth) e para mandar o arquivo de cada
-- foto com o envio assinado que a API entrega. Tabelas, funções e fotos passam pela API Java, que entra
-- como pop_api e usa a chave secreta para o Storage.
--
-- Este arquivo tira o acesso direto que a chave pública do site (anon) e as contas logadas
-- (authenticated) ainda tinham. Rode no SQL Editor do Supabase DEPOIS do schema.sql e do
-- api-usuario-pop_api.sql (e rode de novo se rodar o schema.sql outra vez). Pode rodar mais de uma vez.

-- 1) Tabelas do app: ninguém lê nem grava direto pelo site; só o pop_api (a API)
revoke all on table public.cards, public.card_groups, public.folders, public.stats,
                    public.profiles, public.follows, public.notifications
  from anon, authenticated;

-- 2) Funções que o site chamava direto (perfis, pesquisa, listas, apagar coleção e fotos visíveis)
revoke all on function public.get_profile(text), public.profile_folders(uuid, text),
                       public.profile_cards(uuid, text), public.search_profiles(text),
                       public.follow_list(uuid, text), public.clear_collection(),
                       public.photo_visible(text)
  from public, anon, authenticated;

-- 3) Fotos: o bucket continua privado. A API cria os links (para ver) e os envios assinados (para mandar),
--    e esses links funcionam sem as regras abaixo; ninguém mais lista, lê ou apaga fotos direto.
drop policy if exists "fotos: ler as minhas" on storage.objects;
drop policy if exists "fotos: ver as dos perfis" on storage.objects;
drop policy if exists "fotos: enviar na minha pasta" on storage.objects;
drop policy if exists "fotos: apagar as minhas" on storage.objects;
