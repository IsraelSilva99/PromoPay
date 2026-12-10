-- =============================================================================
-- PromoPay — Schema PostgreSQL para Supabase (com Row-Level Security)
-- Execute este script uma única vez no SQL Editor do seu projeto Supabase.
-- =============================================================================

-- 1. Tabela de Promotores (Bicos)
create table if not exists public.promotores (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  cpf text not null default '',
  banco text not null default '',
  agencia text not null default '',
  tipo_conta text not null default 'C/C',
  conta text not null default '',
  vendedor text not null default '',
  empresa text not null default 'Silvianópolis Filial',
  telefone text not null default '',
  loja text not null default '',
  pagador text not null default '',
  rede text not null default '',
  pagamento numeric(12, 2) not null default 0,
  valor_anterior numeric(12, 2),
  historico_mensal jsonb,
  status text not null default 'Ativo' check (status in ('Ativo', 'Cancelado')),
  data_cancelamento text,
  motivo_cancelamento text,
  pagador_inferido boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_promotores_owner_status
  on public.promotores (owner_id, status);

-- 2. Tabela de Dados Bancários dos Representantes
create table if not exists public.representantes (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  apelidos text[] not null default '{}',
  documento text not null default '',
  banco text not null default '',
  agencia text not null default '',
  tipo_conta text not null default 'C/C',
  conta text not null default '',
  pix text not null default '',
  observacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_representantes_owner
  on public.representantes (owner_id);

-- 3. Tabela de Configurações (Faturamento Mensal da Empresa, Redes e Última Importação)
create table if not exists public.app_settings (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  faturamento_empresa jsonb not null default '{}'::jsonb,
  faturamento_redes jsonb not null default '{}'::jsonb,
  import_summary jsonb,
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- Permissões explícitas para a Data API (role authenticated)
-- =============================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.promotores to authenticated;
grant select, insert, update, delete on public.representantes to authenticated;
grant select, insert, update, delete on public.app_settings to authenticated;

-- =============================================================================
-- Row-Level Security (RLS)
-- =============================================================================
alter table public.promotores enable row level security;
alter table public.representantes enable row level security;
alter table public.app_settings enable row level security;

-- Policies: promotores
drop policy if exists "promotores_select_own" on public.promotores;
create policy "promotores_select_own"
  on public.promotores for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "promotores_insert_own" on public.promotores;
create policy "promotores_insert_own"
  on public.promotores for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "promotores_update_own" on public.promotores;
create policy "promotores_update_own"
  on public.promotores for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "promotores_delete_own" on public.promotores;
create policy "promotores_delete_own"
  on public.promotores for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- Policies: representantes
drop policy if exists "representantes_select_own" on public.representantes;
create policy "representantes_select_own"
  on public.representantes for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "representantes_insert_own" on public.representantes;
create policy "representantes_insert_own"
  on public.representantes for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "representantes_update_own" on public.representantes;
create policy "representantes_update_own"
  on public.representantes for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "representantes_delete_own" on public.representantes;
create policy "representantes_delete_own"
  on public.representantes for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- Policies: app_settings
drop policy if exists "app_settings_select_own" on public.app_settings;
create policy "app_settings_select_own"
  on public.app_settings for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "app_settings_insert_own" on public.app_settings;
create policy "app_settings_insert_own"
  on public.app_settings for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "app_settings_update_own" on public.app_settings;
create policy "app_settings_update_own"
  on public.app_settings for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "app_settings_delete_own" on public.app_settings;
create policy "app_settings_delete_own"
  on public.app_settings for delete
  to authenticated
  using ((select auth.uid()) = owner_id);
