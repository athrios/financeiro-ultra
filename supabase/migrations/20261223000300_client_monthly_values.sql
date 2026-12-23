-- =============================================================================
-- Arquivo B — Histórico da mensalidade por cliente
-- Fonte: docs/diagnostico/11-modelagem-antes-publicar.md, seção 2.
-- Resposta do responsável: 23/12/2026, itens 2, 9, 10, 11, 15 e 16.
-- NÃO aplicar no banco hospedado sem autorização do responsável.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tabela public.client_monthly_values
-- -----------------------------------------------------------------------------
-- Uma linha por valor que a mensalidade de um cliente assumiu.
-- Só inclusão. Sem UPDATE, DELETE, TRUNCATE.
-- valid_from = '-infinity' na carga inicial (MV-03).
create table public.client_monthly_values (
  id            uuid        primary key default gen_random_uuid(),
  client_id     uuid        not null references public.clients (id) on delete restrict,
  monthly_value numeric(14, 2) not null,
  valid_from    timestamptz not null,
  created_at    timestamptz not null default now(),

  constraint client_monthly_values_value_positive check (monthly_value > 0),
  constraint client_monthly_values_client_valid_from_key unique (client_id, valid_from)
);

comment on table public.client_monthly_values is
  'Histórico de mensalidade por cliente. Só de inclusão. Sem percentual, sem status.';
comment on column public.client_monthly_values.valid_from is
  'Instante a partir do qual o valor passou a vigorar. Carga inicial: ''-infinity''. Novas linhas: clock_timestamp() da gravação.';
comment on column public.client_monthly_values.created_at is
  'Instante em que a linha foi inserida. Na carga inicial coincide com o dia da migration; nas demais, igual a valid_from.';

-- -----------------------------------------------------------------------------
-- 2. Auditoria e proteção contra mutação
-- -----------------------------------------------------------------------------
create trigger client_monthly_values_audit
  after insert or update or delete on public.client_monthly_values
  for each row execute function private.audit_row_change('client_monthly_value');

create trigger client_monthly_values_no_mutation
  before update or delete on public.client_monthly_values
  for each row execute function private.prevent_mutation();

create trigger client_monthly_values_no_truncate
  before truncate on public.client_monthly_values
  for each statement execute function private.prevent_truncate();

-- -----------------------------------------------------------------------------
-- 3. RLS e privilégios
-- -----------------------------------------------------------------------------
alter table public.client_monthly_values enable row level security;

-- Leitura: mesma regra de clients (can_read_business inclui PARTNER após migration A).
create policy client_monthly_values_select_business on public.client_monthly_values
  for select to authenticated
  using ((select private.can_read_business()));

-- Ninguém escreve diretamente: só o gatilho de clients (que roda como dono da tabela).
revoke all on public.client_monthly_values from public, anon, authenticated, service_role;
grant select on public.client_monthly_values to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Carga inicial
-- Uma linha por cliente com valid_from = '-infinity' e o valor atual.
-- Idempotente: só insere para clientes sem nenhuma linha.
-- Contexto de auditoria: SCRIPT, sem motivo nem correlação.
-- -----------------------------------------------------------------------------
create or replace function private.load_initial_monthly_values()
returns void
language plpgsql set search_path = '' as $$
begin
  perform private.set_audit_context(
    'Carga inicial da mensalidade da época',
    'SCRIPT',
    null,
    'migration:20261223000300'
  );

  insert into public.client_monthly_values (client_id, monthly_value, valid_from)
  select c.id, c.default_monthly_value, '-infinity'::timestamptz
    from public.clients c
   where not exists (
     select 1 from public.client_monthly_values cmv where cmv.client_id = c.id
   );
end;
$$;

revoke all on function private.load_initial_monthly_values() from public, anon, authenticated, service_role;

select private.load_initial_monthly_values();

-- -----------------------------------------------------------------------------
-- 5. Guarda BEFORE INSERT (MV-04, MV-05, MV-06)
-- Bloqueia inserção direta por authenticated/anon/service_role.
-- Fora da migration, valid_from nunca pode ser '-infinity' nem '+infinity'.
-- O GUC app.recording_monthly_value é ligado pelo gatilho (seção 6).
-- -----------------------------------------------------------------------------
create or replace function private.client_monthly_values_guard_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- MV-05: só o gatilho de clients pode inserir (via GUC app.recording_monthly_value).
  if coalesce(pg_catalog.current_setting('app.recording_monthly_value', true), '') <> 'true' then
    raise exception 'Inserção direta em client_monthly_values não é permitida.'
      using errcode = 'insufficient_privilege';
  end if;

  -- MV-04: fora da migration, valid_from não pode ser infinito.
  -- (A carga inicial chega aqui? Não: ela roda ANTES do gatilho ser criado.)
  if new.valid_from = '-infinity'::timestamptz or new.valid_from = 'infinity'::timestamptz then
    raise exception 'valid_from infinito só é permitido na carga inicial da migration.'
      using errcode = 'invalid_parameter_value';
  end if;

  -- MV-06: monthly_value deve ser igual ao default_monthly_value atual do cliente.
  if new.monthly_value <> (select c.default_monthly_value from public.clients c where c.id = new.client_id) then
    raise exception 'monthly_value diverge do default_monthly_value atual do cliente.'
      using errcode = 'data_exception';
  end if;

  return new;
end;
$$;

revoke execute on function private.client_monthly_values_guard_insert() from public;

create trigger client_monthly_values_guard_insert
  before insert on public.client_monthly_values
  for each row execute function private.client_monthly_values_guard_insert();

-- -----------------------------------------------------------------------------
-- 6. Gatilho em clients: captura INSERT e mudança de default_monthly_value
-- Não é DEFERRABLE, não é SECURITY DEFINER (preserva SEG-RV-01).
-- Roda como o dono da tabela (que tem INSERT em client_monthly_values via service_role
-- ou como postgres na aplicação). authenticated não tem INSERT.
-- -----------------------------------------------------------------------------
create or replace function private.clients_capture_monthly_value()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Liga o GUC antes de inserir (MV-05) e desliga depois.
  perform pg_catalog.set_config('app.recording_monthly_value', 'true', true);

  insert into public.client_monthly_values (client_id, monthly_value, valid_from)
  values (new.id, new.default_monthly_value, pg_catalog.clock_timestamp());

  perform pg_catalog.set_config('app.recording_monthly_value', '', true);
  return null;  -- trigger AFTER, o retorno é ignorado
end;
$$;

revoke execute on function private.clients_capture_monthly_value() from public;

-- Dois triggers separados porque a cláusula WHEN não pode referenciar TG_OP.
-- AFTER INSERT: captura o valor do cliente novo (todo INSERT de clients).
create trigger clients_capture_monthly_value_insert
  after insert on public.clients
  for each row
  execute function private.clients_capture_monthly_value();

-- AFTER UPDATE: só quando o valor muda (WHEN filtra atualizações sem mudança de valor).
create trigger clients_capture_monthly_value_update
  after update of default_monthly_value on public.clients
  for each row
  when (old.default_monthly_value is distinct from new.default_monthly_value)
  execute function private.clients_capture_monthly_value();

-- -----------------------------------------------------------------------------
-- 7. Função de leitura por período
-- Devolve, para cada cliente, o monthly_value vigente na competência do período.
--
-- Corte: "valor vigente no fim do dia 1º em America/Sao_Paulo" (plano item 16).
-- Implementado como: exclusive start of day 2 of M in Brasília.
-- = toda mudança feita no dia 1 (ou antes) entra para o mês M.
--
-- DP-01 (cliente criado depois do dia 1): nenhuma linha antes do corte →
--        usa a linha mais antiga disponível (mensalidade atual no momento da criação).
-- DP-02 (mudança no próprio dia 1): valid_from < corte → incluído no mês M.
-- -----------------------------------------------------------------------------
create or replace function public.monthly_values_for_period(p_period_month date)
returns table (client_id uuid, monthly_value text)
language sql stable security invoker set search_path = '' as $$
  with
    cutoff_cte as (
      -- Exclusive upper bound: start of day 2 of month M in Brasília.
      -- Toda mudança feita no dia 1 (ou antes) tem valid_from < este instante.
      select (
        (p_period_month + interval '1 day')::timestamp
        at time zone 'America/Sao_Paulo'
      )::timestamptz as ts
    ),
    -- Caso normal: linha com maior valid_from antes do corte (pode ser '-infinity').
    before_cutoff as (
      select distinct on (cmv.client_id)
        cmv.client_id,
        cmv.monthly_value
      from public.client_monthly_values cmv, cutoff_cte
      where cmv.valid_from < cutoff_cte.ts
      order by cmv.client_id, cmv.valid_from desc
    ),
    -- DP-01: cliente sem linha antes do corte → usa a linha mais antiga.
    after_only as (
      select distinct on (cmv.client_id)
        cmv.client_id,
        cmv.monthly_value
      from public.client_monthly_values cmv
      where not exists (
        select 1 from before_cutoff bc where bc.client_id = cmv.client_id
      )
      order by cmv.client_id, cmv.valid_from asc
    )
  select client_id, monthly_value::text from before_cutoff
  union all
  select client_id, monthly_value::text from after_only
$$;

revoke execute on function public.monthly_values_for_period(date) from public;
grant  execute on function public.monthly_values_for_period(date) to   authenticated;
