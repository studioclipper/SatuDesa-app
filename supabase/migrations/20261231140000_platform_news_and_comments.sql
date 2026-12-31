create extension if not exists pgcrypto;

create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  title text not null check (char_length(title) between 5 and 180),
  slug text not null unique,
  excerpt text not null default '' check (char_length(excerpt) <= 400),
  content text not null,
  cover_image_url text,
  category text not null default 'Umum',
  tags text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  is_featured boolean not null default false,
  scheduled_at timestamptz,
  published_at timestamptz,
  views_count bigint not null default 0 check (views_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists news_articles_public_idx on public.news_articles(status, published_at desc);
create index if not exists news_articles_category_idx on public.news_articles(category, published_at desc);
create index if not exists news_articles_featured_idx on public.news_articles(is_featured, published_at desc) where status = 'published';

create table if not exists public.news_comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.news_articles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.news_comments(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 2 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','hidden','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists news_comments_article_status_idx on public.news_comments(article_id,status,created_at);
create index if not exists news_comments_user_created_idx on public.news_comments(user_id,created_at desc);

alter table public.news_articles enable row level security;
alter table public.news_comments enable row level security;

drop policy if exists news_articles_public_read on public.news_articles;
create policy news_articles_public_read on public.news_articles for select to anon, authenticated
using (status = 'published' and published_at is not null and published_at <= now());
drop policy if exists news_articles_admin_manage on public.news_articles;
create policy news_articles_admin_manage on public.news_articles for all to authenticated
using ((select app_private.is_platform_admin()))
with check ((select app_private.is_platform_admin()));

drop policy if exists news_comments_public_read on public.news_comments;
create policy news_comments_public_read on public.news_comments for select to anon, authenticated
using ((status = 'approved' and exists (select 1 from public.news_articles a where a.id = article_id and a.status = 'published' and a.published_at <= now())) or (select auth.uid()) = user_id);
drop policy if exists news_comments_member_insert on public.news_comments;
create policy news_comments_member_insert on public.news_comments for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and exists (
    select 1 from public.news_articles a
    where a.id = article_id and a.status = 'published' and a.published_at <= now()
  )
  and (parent_id is null or exists (
    select 1 from public.news_comments parent
    where parent.id = parent_id and parent.article_id = article_id and parent.status = 'approved'
  ))
);
drop policy if exists news_comments_admin_manage on public.news_comments;
create policy news_comments_admin_manage on public.news_comments for all to authenticated
using ((select app_private.is_platform_admin()))
with check ((select app_private.is_platform_admin()));

revoke all on public.news_articles, public.news_comments from public;
grant select on public.news_articles, public.news_comments to anon, authenticated;
grant insert, update, delete on public.news_articles to authenticated;
grant insert on public.news_comments to authenticated;
grant update, delete on public.news_comments to authenticated;

create or replace function public.set_news_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end; $$;
revoke all on function public.set_news_updated_at() from public, anon, authenticated;
drop trigger if exists news_articles_updated_at on public.news_articles;
create trigger news_articles_updated_at before update on public.news_articles
for each row execute function public.set_news_updated_at();
drop trigger if exists news_comments_updated_at on public.news_comments;
create trigger news_comments_updated_at before update on public.news_comments
for each row execute function public.set_news_updated_at();

create or replace function public.publish_scheduled_news()
returns integer language plpgsql security definer set search_path = ''
as $$
declare changed integer;
begin
  update public.news_articles
  set status = 'published', published_at = coalesce(scheduled_at, now()), updated_at = now()
  where status = 'scheduled' and scheduled_at is not null and scheduled_at <= now();
  get diagnostics changed = row_count;
  return changed;
end;
$$;
revoke all on function public.publish_scheduled_news() from public, anon, authenticated;
grant execute on function public.publish_scheduled_news() to service_role, anon, authenticated;


-- Keep platform publishing and moderation actions visible in the existing audit log.
drop trigger if exists news_articles_audit_log on public.news_articles;
create trigger news_articles_audit_log after insert or update or delete on public.news_articles
for each row execute function public.write_village_audit_log();
drop trigger if exists news_comments_audit_log on public.news_comments;
create trigger news_comments_audit_log after insert or update or delete on public.news_comments
for each row execute function public.write_village_audit_log();

-- Public article covers are readable by everyone, but only platform admins can upload or replace them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('news-media', 'news-media', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists news_media_admin_insert on storage.objects;
create policy news_media_admin_insert on storage.objects for insert to authenticated
with check (bucket_id = 'news-media' and (select app_private.is_platform_admin()));
drop policy if exists news_media_admin_update on storage.objects;
create policy news_media_admin_update on storage.objects for update to authenticated
using (bucket_id = 'news-media' and (select app_private.is_platform_admin()))
with check (bucket_id = 'news-media' and (select app_private.is_platform_admin()));
drop policy if exists news_media_admin_delete on storage.objects;
create policy news_media_admin_delete on storage.objects for delete to authenticated
using (bucket_id = 'news-media' and (select app_private.is_platform_admin()));
