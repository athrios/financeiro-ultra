-- =============================================================================
-- Competência, recebimento e divisão gravada
-- Fonte: docs/diagnostico/04-modelagem-dados.md
-- Não copia docs/legado/07-10/. Sem organization_id, sem percentual, sem
-- compensação, sem liquidação e sem enum de estado da competência.
-- O arquivo fica no repositório. Não é aplicado no banco hospedado por esta entrega.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Estado do recebimento
-- -----------------------------------------------------------------------------
create type public.receipt_state as enum ('CONFIRMED', 'REVERSED');

-- -----------------------------------------------------------------------------
-- 2. Tabelas
-- -----------------------------------------------------------------------------
create table public.competencies (
  id                   uuid primary key default gen_random_uuid(),
  period_month         date not null,
  division_recorded_at timestamptz,
  created_at           timestamptz not null default now(),
  constraint competencies_period_month_key unique (period_month),
  constraint competencies_period_month_first_day check (extract(day from period_month) = 1)
);

comment on table public.competencies is
  'Um mês civil. division_recorded_at nulo: aberta. Preenchido: a divisão daquele ato pode ser liquidada depois. Sem status de conferência ou liquidação.';

create table public.receipts (
  id             uuid primary key default gen_random_uuid(),
  competency_id  uuid not null references public.competencies (id) on delete restrict,
  client_id      uuid not null references public.clients (id) on delete restrict,
  receiver_id    uuid not null references public.receivers (id) on delete restrict,
  amount         numeric(14, 2) not null,
  paid_on        date not null,
  state          public.receipt_state not null default 'CONFIRMED',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint receipts_amount_positive check (amount > 0)
);

comment on table public.receipts is
  'Recebimento confirmado ou estornado. Sem comprovante, sem percentual e sem chave única de cliente por competência.';

create table public.receipt_allocations (
  id         uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.receipts (id) on delete restrict,
  partner_id uuid not null references public.partners (id) on delete restrict,
  amount     numeric(14, 2) not null,
  created_at timestamptz not null default now(),
  constraint receipt_allocations_receipt_partner_key unique (receipt_id, partner_id),
  constraint receipt_allocations_amount_non_negative check (amount >= 0)
);

comment on table public.receipt_allocations is
  'Divisão gravada: sócio e valor em dinheiro. O centavo restante fica dentro de amount. Sem percentual e sem coluna de ajuste.';

create table public.reversal_obligations (
  id                   uuid primary key default gen_random_uuid(),
  receipt_id           uuid not null references public.receipts (id) on delete restrict,
  debtor_partner_id    uuid not null references public.partners (id) on delete restrict,
  creditor_receiver_id uuid not null references public.receivers (id) on delete restrict,
  amount               numeric(14, 2) not null,
  created_at           timestamptz not null default now(),
  constraint reversal_obligations_receipt_debtor_key unique (receipt_id, debtor_partner_id),
  constraint reversal_obligations_amount_positive check (amount > 0)
);

comment on table public.reversal_obligations is
  'Dívida do estorno depois da divisão gravada. Sem paid_at e sem status. O dinheiro continua fora do sistema.';

-- -----------------------------------------------------------------------------
-- 3. Dia de vencimento no cliente. Sem backfill: as linhas atuais ficam nulas.
-- -----------------------------------------------------------------------------
alter table public.clients
  add column due_day smallint,
  add constraint clients_due_day_range check (due_day is null or due_day between 1 and 31);

comment on column public.clients.due_day is
  'Dia de vencimento, 1 a 31, ou nulo quando o Administrador ainda não informou. Não é data por competência e não mede atraso.';

-- -----------------------------------------------------------------------------
-- 4. Índices
-- -----------------------------------------------------------------------------
create index receipts_competency_state_idx on public.receipts (competency_id, state);
create index receipts_client_competency_idx on public.receipts (client_id, competency_id);
create index receipts_receiver_idx on public.receipts (receiver_id);
create index reversal_obligations_creditor_idx on public.reversal_obligations (creditor_receiver_id);
create index reversal_obligations_debtor_idx on public.reversal_obligations (debtor_partner_id);

-- -----------------------------------------------------------------------------
-- 5. Relógio civil e divisão igual (não concedidas a authenticated)
-- -----------------------------------------------------------------------------
create function private.civil_date(p_instant timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p_instant at time zone 'America/Sao_Paulo')::date;
$$;

-- FNV-1a 32 bits, o mesmo de src/domain/shared/apportion.ts: offset 2166136261, primo 16777619.
-- O resultado é o inteiro sem sinal de 32 bits, em bigint.
create function private.fnv1a32(p_text text)
returns bigint
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_hash bigint := 2166136261;
  v_i int;
begin
  for v_i in 1 .. coalesce(pg_catalog.char_length(p_text), 0) loop
    v_hash := (v_hash # pg_catalog.ascii(pg_catalog.substr(p_text, v_i, 1))) & 4294967295;
    v_hash := (v_hash * 16777619) & 4294967295;
  end loop;
  return v_hash;
end;
$$;

-- Pesos iguais, equivalente a splitEqually neste uso. Chave: p_tie_break || ':' || partner_key.
create function private.split_equally(p_amount numeric, p_partner_keys text[], p_tie_break text)
returns table (partner_key text, amount numeric(14, 2))
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_cents bigint;
  v_n int;
  v_base bigint;
  v_rest bigint;
  v_rank int := 0;
  v_key text;
begin
  if p_amount is null or p_amount < 0 or p_amount <> pg_catalog.round(p_amount, 2) then
    raise exception 'Valor da divisão inválido.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_AMOUNT';
  end if;

  v_n := coalesce(pg_catalog.cardinality(p_partner_keys), 0);
  if v_n < 1 then
    raise exception 'Divisão igual exige ao menos um sócio.'
      using errcode = 'invalid_parameter_value', hint = 'NO_ACTIVE_PARTNER';
  end if;
  if exists (select 1 from pg_catalog.unnest(p_partner_keys) k where k is null)
     or (select count(distinct k) from pg_catalog.unnest(p_partner_keys) k) <> v_n then
    raise exception 'Divisão igual não aceita sócios repetidos.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_PARTNERS';
  end if;

  v_cents := (p_amount * 100)::bigint;
  v_base := v_cents / v_n;
  v_rest := v_cents % v_n;

  for v_key in
    select k
      from pg_catalog.unnest(p_partner_keys) as u(k)
     order by private.fnv1a32(coalesce(p_tie_break, '') || ':' || k), k collate "C"
  loop
    v_rank := v_rank + 1;
    partner_key := v_key;
    amount := ((v_base + case when v_rank <= v_rest then 1 else 0 end)::numeric) / 100;
    return next;
  end loop;
end;
$$;

create function private.require_operate()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.can_operate() then
    raise exception 'Somente Administrador ou Operador faz esta operação.'
      using errcode = 'insufficient_privilege', hint = 'OPERATE_REQUIRED';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Guardas
-- -----------------------------------------------------------------------------
create function private.competencies_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'competencies é imutável: operação DELETE não permitida.'
      using errcode = 'insufficient_privilege';
  end if;

  if new.id is distinct from old.id
     or new.period_month is distinct from old.period_month
     or new.created_at is distinct from old.created_at then
    raise exception 'Identidade da competência é imutável.'
      using errcode = 'insufficient_privilege', hint = 'COMPETENCY_IMMUTABLE';
  end if;

  if old.division_recorded_at is not null
     and new.division_recorded_at is distinct from old.division_recorded_at then
    raise exception 'A divisão desta competência já foi gravada.'
      using errcode = 'P0001', hint = 'DIVISION_ALREADY_RECORDED';
  end if;

  if old.division_recorded_at is null and new.division_recorded_at is null then
    return new;
  end if;

  return new;
end;
$$;

create function private.receipts_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'receipts é imutável: operação DELETE não permitida.'
      using errcode = 'insufficient_privilege';
  end if;

  if tg_op = 'INSERT' then
    if new.state is distinct from 'CONFIRMED' then
      raise exception 'O recebimento nasce confirmado.'
        using errcode = 'invalid_parameter_value', hint = 'INVALID_STATE';
    end if;
    if exists (
      select 1 from public.competencies c
       where c.id = new.competency_id and c.division_recorded_at is not null
    ) then
      raise exception 'Esta competência já não aceita lançamento.'
        using errcode = 'P0001', hint = 'COMPETENCY_CLOSED';
    end if;
    if not exists (
      select 1 from public.competencies c
       where c.id = new.competency_id
         and c.period_month = pg_catalog.date_trunc('month', new.paid_on)::date
    ) then
      raise exception 'A data do pagamento não cai no mês da competência.'
        using errcode = 'invalid_parameter_value', hint = 'PAID_ON_OUTSIDE_MONTH';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id
     or new.competency_id is distinct from old.competency_id
     or new.client_id is distinct from old.client_id
     or new.receiver_id is distinct from old.receiver_id
     or new.amount is distinct from old.amount
     or new.paid_on is distinct from old.paid_on
     or new.created_at is distinct from old.created_at then
    raise exception 'Os dados do recebimento não mudam.'
      using errcode = 'insufficient_privilege', hint = 'RECEIPT_IMMUTABLE';
  end if;

  if old.state = 'REVERSED' and new.state is distinct from 'REVERSED' then
    raise exception 'Este recebimento já está estornado.'
      using errcode = 'P0001', hint = 'ALREADY_REVERSED';
  end if;

  if old.state = 'CONFIRMED' and new.state is distinct from 'CONFIRMED' and new.state is distinct from 'REVERSED' then
    raise exception 'O recebimento só passa de confirmado a estornado.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_STATE';
  end if;

  return new;
end;
$$;

create function private.receipt_allocations_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('app.recording_division', true) is distinct from 'on' then
    raise exception 'Parcela só nasce ao gravar a divisão.'
      using errcode = 'insufficient_privilege', hint = 'ALLOCATION_OUTSIDE_ACT';
  end if;
  if not exists (
    select 1 from public.receipts r
     where r.id = new.receipt_id and r.state = 'CONFIRMED'
  ) then
    raise exception 'Só recebimento confirmado entra na divisão.'
      using errcode = 'P0001', hint = 'RECEIPT_NOT_CONFIRMED';
  end if;
  return new;
end;
$$;

create function private.reversal_obligations_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('app.recording_reversal', true) is distinct from 'on' then
    raise exception 'Obrigação só nasce ao marcar estornado.'
      using errcode = 'insufficient_privilege', hint = 'OBLIGATION_OUTSIDE_MARK';
  end if;
  return new;
end;
$$;

create function private.assert_allocation_set()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_amount numeric(14, 2);
  v_client uuid;
  v_sum numeric(14, 2);
  v_max numeric(14, 2);
  v_min numeric(14, 2);
  v_expected uuid[];
  v_actual uuid[];
begin
  select r.amount, r.client_id into v_amount, v_client
    from public.receipts r where r.id = new.receipt_id;

  select coalesce(sum(a.amount), 0), max(a.amount), min(a.amount)
    into v_sum, v_max, v_min
    from public.receipt_allocations a
   where a.receipt_id = new.receipt_id;

  if v_sum is distinct from v_amount or v_min < 0 or (v_max - v_min) > 0.01 then
    raise exception 'A soma das parcelas não fecha o recebimento.'
      using errcode = 'P0001', hint = 'ALLOCATION_SUM';
  end if;

  select coalesce(array_agg(cp.partner_id order by cp.partner_id), '{}'::uuid[])
    into v_expected
    from public.client_partners cp
   where cp.client_id = v_client and cp.active;

  select coalesce(array_agg(a.partner_id order by a.partner_id), '{}'::uuid[])
    into v_actual
    from public.receipt_allocations a
   where a.receipt_id = new.receipt_id;

  if v_actual is distinct from v_expected then
    raise exception 'As parcelas não são os sócios indicados ativos.'
      using errcode = 'P0001', hint = 'ALLOCATION_PARTNERS';
  end if;

  return null;
end;
$$;

create function private.assert_reversal_set(p_receipt_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_state public.receipt_state;
  v_amount numeric(14, 2);
  v_receiver uuid;
  v_owner uuid;
  v_owner_share numeric(14, 2);
  v_sum numeric(14, 2);
  v_has_allocation boolean;
begin
  select r.state, r.amount, r.receiver_id into v_state, v_amount, v_receiver
    from public.receipts r where r.id = p_receipt_id;

  v_has_allocation := exists (select 1 from public.receipt_allocations a where a.receipt_id = p_receipt_id);

  if v_state = 'CONFIRMED' then
    if exists (select 1 from public.reversal_obligations o where o.receipt_id = p_receipt_id) then
      raise exception 'Recebimento confirmado não tem obrigação.'
        using errcode = 'P0001', hint = 'CONFIRMED_HAS_OBLIGATION';
    end if;
    return;
  end if;

  if not v_has_allocation then
    if exists (select 1 from public.reversal_obligations o where o.receipt_id = p_receipt_id) then
      raise exception 'Estorno antes da divisão não cria obrigação.'
        using errcode = 'P0001', hint = 'REVERSAL_WITHOUT_ALLOCATION';
    end if;
    return;
  end if;

  select r.partner_id into v_owner from public.receivers r where r.id = v_receiver;

  select a.amount into v_owner_share
    from public.receipt_allocations a
   where a.receipt_id = p_receipt_id and a.partner_id = v_owner;

  select coalesce(sum(o.amount), 0) into v_sum
    from public.reversal_obligations o
   where o.receipt_id = p_receipt_id;

  if v_sum is distinct from (v_amount - coalesce(v_owner_share, 0)) then
    raise exception 'A soma das obrigações não fecha o reembolso.'
      using errcode = 'P0001', hint = 'OBLIGATION_SUM';
  end if;

  if exists (
    select 1
      from public.reversal_obligations o
      left join public.receipt_allocations a
        on a.receipt_id = o.receipt_id and a.partner_id = o.debtor_partner_id
     where o.receipt_id = p_receipt_id
       and (o.creditor_receiver_id is distinct from v_receiver
            or o.debtor_partner_id is not distinct from v_owner
            or a.amount is null
            or a.amount <= 0
            or o.amount is distinct from a.amount)
  ) then
    raise exception 'A obrigação não segue a parcela gravada.'
      using errcode = 'P0001', hint = 'OBLIGATION_MISMATCH';
  end if;

  if exists (
    select 1
      from public.receipt_allocations a
     where a.receipt_id = p_receipt_id
       and a.amount > 0
       and a.partner_id is distinct from v_owner
       and not exists (
         select 1 from public.reversal_obligations o
          where o.receipt_id = a.receipt_id and o.debtor_partner_id = a.partner_id
       )
  ) then
    raise exception 'Falta obrigação de um sócio da divisão.'
      using errcode = 'P0001', hint = 'OBLIGATION_MISSING';
  end if;
end;
$$;

create function private.assert_reversal_from_obligation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_reversal_set(new.receipt_id);
  return null;
end;
$$;

create function private.assert_reversal_from_receipt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.state is distinct from old.state or tg_op = 'INSERT' then
    perform private.assert_reversal_set(new.id);
  end if;
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Triggers
-- -----------------------------------------------------------------------------
create trigger competencies_guard
  before update or delete on public.competencies
  for each row execute function private.competencies_guard();
create trigger competencies_audit
  after insert or update or delete on public.competencies
  for each row execute function private.audit_row_change('competency');
create trigger competencies_no_truncate
  before truncate on public.competencies
  for each statement execute function private.prevent_truncate();

create trigger receipts_set_updated_at
  before update on public.receipts
  for each row execute function private.set_updated_at();
create trigger receipts_guard
  before insert or update or delete on public.receipts
  for each row execute function private.receipts_guard();
create trigger receipts_audit
  after insert or update or delete on public.receipts
  for each row execute function private.audit_row_change('receipt');
create trigger receipts_no_truncate
  before truncate on public.receipts
  for each statement execute function private.prevent_truncate();
create constraint trigger receipts_assert_reversal
  after insert or update on public.receipts
  deferrable initially deferred
  for each row execute function private.assert_reversal_from_receipt();

create trigger receipt_allocations_guard
  before insert on public.receipt_allocations
  for each row execute function private.receipt_allocations_guard();
create trigger receipt_allocations_immutable
  before update or delete on public.receipt_allocations
  for each row execute function private.prevent_mutation();
create trigger receipt_allocations_audit
  after insert or update or delete on public.receipt_allocations
  for each row execute function private.audit_row_change('receipt_allocation');
create trigger receipt_allocations_no_truncate
  before truncate on public.receipt_allocations
  for each statement execute function private.prevent_truncate();
create constraint trigger receipt_allocations_assert_set
  after insert on public.receipt_allocations
  deferrable initially deferred
  for each row execute function private.assert_allocation_set();

create trigger reversal_obligations_guard
  before insert on public.reversal_obligations
  for each row execute function private.reversal_obligations_guard();
create trigger reversal_obligations_immutable
  before update or delete on public.reversal_obligations
  for each row execute function private.prevent_mutation();
create trigger reversal_obligations_audit
  after insert or update or delete on public.reversal_obligations
  for each row execute function private.audit_row_change('reversal_obligation');
create trigger reversal_obligations_no_truncate
  before truncate on public.reversal_obligations
  for each statement execute function private.prevent_truncate();
create constraint trigger reversal_obligations_assert_set
  after insert on public.reversal_obligations
  deferrable initially deferred
  for each row execute function private.assert_reversal_from_obligation();

-- -----------------------------------------------------------------------------
-- 8. RLS: só leitura para quem já lê o negócio. Sem política de escrita.
-- -----------------------------------------------------------------------------
alter table public.competencies enable row level security;
alter table public.receipts enable row level security;
alter table public.receipt_allocations enable row level security;
alter table public.reversal_obligations enable row level security;

create policy competencies_select_business on public.competencies
  for select to authenticated
  using ((select private.can_read_business()));

create policy receipts_select_business on public.receipts
  for select to authenticated
  using ((select private.can_read_business()));

create policy receipt_allocations_select_business on public.receipt_allocations
  for select to authenticated
  using ((select private.can_read_business()));

create policy reversal_obligations_select_business on public.reversal_obligations
  for select to authenticated
  using ((select private.can_read_business()));

revoke all on table public.competencies, public.receipts, public.receipt_allocations, public.reversal_obligations
  from public, anon, authenticated, service_role;
grant select on public.competencies, public.receipts, public.receipt_allocations, public.reversal_obligations
  to authenticated;

-- -----------------------------------------------------------------------------
-- 9. Funções de negócio
-- -----------------------------------------------------------------------------
create function private.ensure_competencies()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := private.civil_date(pg_catalog.clock_timestamp());
  v_start date := pg_catalog.date_trunc('month', v_today)::date;
  v_end date := (v_start + interval '24 months')::date;
  v_count integer;
  v_reason text := coalesce(pg_catalog.current_setting('app.audit_reason', true), '');
  v_source text := coalesce(pg_catalog.current_setting('app.audit_source', true), '');
begin
  if not private.can_read_business() then
    raise exception 'Sem permissão para consultar competências.'
      using errcode = 'insufficient_privilege', hint = 'READ_REQUIRED';
  end if;

  perform pg_catalog.set_config('app.audit_reason', '', true);
  perform pg_catalog.set_config('app.audit_source', 'SYSTEM', true);

  insert into public.competencies (period_month)
  select gs::date
    from pg_catalog.generate_series(v_start, v_end, interval '1 month') as gs
  on conflict (period_month) do nothing;

  get diagnostics v_count = row_count;

  perform pg_catalog.set_config('app.audit_reason', v_reason, true);
  perform pg_catalog.set_config('app.audit_source', v_source, true);
  return v_count;
end;
$$;

create function private.confirm_receipt(
  p_competency_id  uuid,
  p_client_id      uuid,
  p_receiver_id    uuid,
  p_amount         text,
  p_paid_on        date,
  p_reason         text default null,
  p_correlation_id uuid default null
) returns public.receipts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_competency public.competencies;
  v_client public.clients;
  v_receiver public.receivers;
  v_partner public.partners;
  v_amount numeric(14, 2);
  v_receipt public.receipts;
begin
  perform private.require_operate();
  perform private.set_audit_context(p_reason, 'UI', p_correlation_id);
  perform private.ensure_competencies();

  select * into v_competency from public.competencies c where c.id = p_competency_id for update;
  if not found then
    raise exception 'Competência não encontrada.'
      using errcode = 'P0002', hint = 'NOT_FOUND';
  end if;
  if v_competency.division_recorded_at is not null then
    raise exception 'Esta competência já não aceita lançamento.'
      using errcode = 'P0001', hint = 'COMPETENCY_CLOSED';
  end if;

  begin
    v_amount := private.to_money(p_amount);
  exception when invalid_parameter_value or numeric_value_out_of_range then
    raise exception 'Valor do recebimento inválido.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_AMOUNT',
            detail = pg_catalog.jsonb_build_object('field', 'amount')::text;
  end;
  if v_amount <= 0 then
    raise exception 'O valor do recebimento precisa ser maior que zero.'
      using errcode = 'invalid_parameter_value', hint = 'AMOUNT_NOT_POSITIVE',
            detail = pg_catalog.jsonb_build_object('field', 'amount')::text;
  end if;

  if p_paid_on is null or pg_catalog.date_trunc('month', p_paid_on)::date is distinct from v_competency.period_month then
    raise exception 'A data do pagamento não cai no mês da competência.'
      using errcode = 'invalid_parameter_value', hint = 'PAID_ON_OUTSIDE_MONTH',
            detail = pg_catalog.jsonb_build_object('field', 'paid_on')::text;
  end if;

  select * into v_client from public.clients c where c.id = p_client_id for share;
  if not found then
    raise exception 'Cliente não encontrado.' using errcode = 'P0002', hint = 'NOT_FOUND';
  end if;
  select * into v_receiver from public.receivers r where r.id = p_receiver_id for share;
  if not found then
    raise exception 'Recebedor não encontrado.' using errcode = 'P0002', hint = 'NOT_FOUND';
  end if;
  select * into v_partner from public.partners p where p.id = v_receiver.partner_id for share;
  if not found then
    raise exception 'Sócio não encontrado.' using errcode = 'P0002', hint = 'NOT_FOUND';
  end if;

  if not v_client.active then
    raise exception 'Este cliente está inativo.'
      using errcode = 'P0001', hint = 'CLIENT_INACTIVE',
            detail = pg_catalog.jsonb_build_object('field', 'client_id')::text;
  end if;
  if not v_receiver.active then
    raise exception 'Este recebedor está inativo.'
      using errcode = 'P0001', hint = 'RECEIVER_INACTIVE',
            detail = pg_catalog.jsonb_build_object('field', 'receiver_id')::text;
  end if;
  if not v_partner.active then
    raise exception 'O sócio deste recebedor está inativo.'
      using errcode = 'P0001', hint = 'PARTNER_INACTIVE',
            detail = pg_catalog.jsonb_build_object('field', 'receiver_id')::text;
  end if;

  insert into public.receipts (competency_id, client_id, receiver_id, amount, paid_on, state)
  values (p_competency_id, p_client_id, p_receiver_id, v_amount, p_paid_on, 'CONFIRMED')
  returning * into v_receipt;

  return v_receipt;
end;
$$;

create function private.record_division(
  p_competency_id  uuid,
  p_reason         text default null,
  p_correlation_id uuid default null
) returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_competency public.competencies;
  v_receipt public.receipts;
  v_partner_ids uuid[];
  v_keys text[];
  v_recorded_at timestamptz;
  v_receipt_ids uuid[] := '{}'::uuid[];
begin
  perform private.require_admin();
  perform private.set_audit_context(p_reason, 'UI', p_correlation_id);

  select * into v_competency from public.competencies c where c.id = p_competency_id for update;
  if not found then
    raise exception 'Competência não encontrada.' using errcode = 'P0002', hint = 'NOT_FOUND';
  end if;
  if v_competency.division_recorded_at is not null then
    raise exception 'A divisão desta competência já foi gravada.'
      using errcode = 'P0001', hint = 'DIVISION_ALREADY_RECORDED';
  end if;

  perform 1 from public.receipts r
   where r.competency_id = p_competency_id and r.state = 'CONFIRMED'
   order by r.id
   for update;

  perform 1 from public.clients c
   where c.id in (
     select r.client_id from public.receipts r
      where r.competency_id = p_competency_id and r.state = 'CONFIRMED'
   )
   order by c.id
   for share;

  for v_receipt in
    select r.* from public.receipts r
     where r.competency_id = p_competency_id and r.state = 'CONFIRMED'
     order by r.id
  loop
    if exists (select 1 from public.receipt_allocations a where a.receipt_id = v_receipt.id) then
      continue;
    end if;
    select coalesce(array_agg(cp.partner_id order by cp.partner_id), '{}'::uuid[])
      into v_partner_ids
      from public.client_partners cp
     where cp.client_id = v_receipt.client_id and cp.active;
    if coalesce(pg_catalog.cardinality(v_partner_ids), 0) < 1 then
      raise exception 'Há recebimento de cliente sem sócio indicado ativo.'
        using errcode = 'P0001', hint = 'NO_ACTIVE_PARTNER';
    end if;
  end loop;

  perform pg_catalog.set_config('app.recording_division', 'on', true);

  for v_receipt in
    select r.* from public.receipts r
     where r.competency_id = p_competency_id
       and r.state = 'CONFIRMED'
       and not exists (select 1 from public.receipt_allocations a where a.receipt_id = r.id)
     order by r.id
  loop
    select coalesce(array_agg(cp.partner_id::text order by cp.partner_id), '{}'::text[])
      into v_keys
      from public.client_partners cp
     where cp.client_id = v_receipt.client_id and cp.active;

    insert into public.receipt_allocations (receipt_id, partner_id, amount)
    select v_receipt.id, s.partner_key::uuid, s.amount
      from private.split_equally(v_receipt.amount, v_keys, v_receipt.id::text) s;

    v_receipt_ids := v_receipt_ids || v_receipt.id;
  end loop;

  perform pg_catalog.set_config('app.recording_division', '', true);

  v_recorded_at := pg_catalog.clock_timestamp();
  update public.competencies
     set division_recorded_at = v_recorded_at
   where id = p_competency_id;

  perform private.audit_event(
    'competency',
    p_competency_id,
    'RECORD_DIVISION',
    pg_catalog.jsonb_build_object('division_recorded_at', v_recorded_at, 'receipt_ids', pg_catalog.to_jsonb(v_receipt_ids))
  );

  return v_recorded_at;
end;
$$;

create function private.mark_receipt_reversed(
  p_receipt_id          uuid,
  p_expected_updated_at timestamptz,
  p_reason              text default null,
  p_correlation_id      uuid default null
) returns public.receipts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_receipt public.receipts;
  v_owner uuid;
begin
  perform private.require_operate();
  perform private.set_audit_context(p_reason, 'UI', p_correlation_id);

  select * into v_receipt from public.receipts r where r.id = p_receipt_id for update;
  if not found then
    raise exception 'Recebimento não encontrado.' using errcode = 'P0002', hint = 'NOT_FOUND';
  end if;

  perform private.assert_version(v_receipt.updated_at, p_expected_updated_at);

  if v_receipt.state = 'REVERSED' then
    raise exception 'Este recebimento já está estornado.'
      using errcode = 'P0001', hint = 'ALREADY_REVERSED';
  end if;

  update public.receipts set state = 'REVERSED' where id = v_receipt.id;

  if exists (select 1 from public.receipt_allocations a where a.receipt_id = v_receipt.id) then
    select r.partner_id into v_owner from public.receivers r where r.id = v_receipt.receiver_id;

    perform pg_catalog.set_config('app.recording_reversal', 'on', true);

    insert into public.reversal_obligations (receipt_id, debtor_partner_id, creditor_receiver_id, amount)
    select v_receipt.id, a.partner_id, v_receipt.receiver_id, a.amount
      from public.receipt_allocations a
     where a.receipt_id = v_receipt.id
       and a.amount > 0
       and a.partner_id is distinct from v_owner;

    perform pg_catalog.set_config('app.recording_reversal', '', true);
  end if;

  select * into v_receipt from public.receipts r where r.id = p_receipt_id;
  return v_receipt;
end;
$$;

create function public.ensure_competencies()
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.ensure_competencies();
$$;

create function public.confirm_receipt(
  p_competency_id  uuid,
  p_client_id      uuid,
  p_receiver_id    uuid,
  p_amount         text,
  p_paid_on        date,
  p_reason         text default null,
  p_correlation_id uuid default null
) returns public.receipts
language sql
security invoker
set search_path = ''
as $$
  select * from private.confirm_receipt(
    p_competency_id, p_client_id, p_receiver_id, p_amount, p_paid_on, p_reason, p_correlation_id
  );
$$;

create function public.record_division(
  p_competency_id  uuid,
  p_reason         text default null,
  p_correlation_id uuid default null
) returns timestamptz
language sql
security invoker
set search_path = ''
as $$
  select private.record_division(p_competency_id, p_reason, p_correlation_id);
$$;

create function public.mark_receipt_reversed(
  p_receipt_id          uuid,
  p_expected_updated_at timestamptz,
  p_reason              text default null,
  p_correlation_id      uuid default null
) returns public.receipts
language sql
security invoker
set search_path = ''
as $$
  select * from private.mark_receipt_reversed(p_receipt_id, p_expected_updated_at, p_reason, p_correlation_id);
$$;

revoke execute on function private.civil_date(timestamptz) from public;
revoke execute on function private.fnv1a32(text) from public;
revoke execute on function private.split_equally(numeric, text[], text) from public;
revoke execute on function private.require_operate() from public;
revoke execute on function private.competencies_guard() from public;
revoke execute on function private.receipts_guard() from public;
revoke execute on function private.receipt_allocations_guard() from public;
revoke execute on function private.reversal_obligations_guard() from public;
revoke execute on function private.assert_allocation_set() from public;
revoke execute on function private.assert_reversal_set(uuid) from public;
revoke execute on function private.assert_reversal_from_obligation() from public;
revoke execute on function private.assert_reversal_from_receipt() from public;
revoke execute on function private.ensure_competencies() from public;
revoke execute on function private.confirm_receipt(uuid, uuid, uuid, text, date, text, uuid) from public;
revoke execute on function private.record_division(uuid, text, uuid) from public;
revoke execute on function private.mark_receipt_reversed(uuid, timestamptz, text, uuid) from public;

revoke execute on function public.ensure_competencies() from public, anon;
revoke execute on function public.confirm_receipt(uuid, uuid, uuid, text, date, text, uuid) from public, anon;
revoke execute on function public.record_division(uuid, text, uuid) from public, anon;
revoke execute on function public.mark_receipt_reversed(uuid, timestamptz, text, uuid) from public, anon;

grant execute on function private.ensure_competencies() to authenticated;
grant execute on function private.confirm_receipt(uuid, uuid, uuid, text, date, text, uuid) to authenticated;
grant execute on function private.record_division(uuid, text, uuid) to authenticated;
grant execute on function private.mark_receipt_reversed(uuid, timestamptz, text, uuid) to authenticated;

grant execute on function public.ensure_competencies() to authenticated;
grant execute on function public.confirm_receipt(uuid, uuid, uuid, text, date, text, uuid) to authenticated;
grant execute on function public.record_division(uuid, text, uuid) to authenticated;
grant execute on function public.mark_receipt_reversed(uuid, timestamptz, text, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 10. save_client grava due_day, sem default. set_client_active é recriada para
--     o tipo da linha incluir a coluna. search_clients devolve o dia ao formulário.
-- -----------------------------------------------------------------------------
drop function public.save_client(uuid, text, text, text, text, text, uuid[], jsonb, timestamptz, uuid[], text, uuid);
drop function private.save_client(uuid, text, text, text, text, text, uuid[], jsonb, timestamptz, uuid[], text, uuid);

create function private.save_client(
  p_client_id                  uuid,
  p_legal_name                 text,
  p_trade_name                 text,
  p_document                   text,
  p_default_monthly_value      text,
  p_notes                      text,
  p_partner_ids                uuid[],
  p_aliases                    jsonb,
  p_expected_updated_at        timestamptz,
  p_due_day                    smallint,
  p_acknowledged_duplicate_ids uuid[] default null,
  p_reason                     text default null,
  p_correlation_id             uuid default null
) returns public.clients
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_ws         constant text := E' \t\r\n';
  v_client     public.clients;
  v_legal      text := pg_catalog.btrim(p_legal_name, E' \t\r\n');
  v_trade      text := nullif(pg_catalog.btrim(p_trade_name, E' \t\r\n'), '');
  v_notes      text := nullif(pg_catalog.btrim(p_notes, E' \t\r\n'), '');
  v_document   text := private.normalize_document(p_document);
  v_amount     numeric(14, 2);
  v_partner_ids uuid[];
  v_prev_ids   uuid[] := '{}'::uuid[];
  v_inactive   jsonb;
  v_found      int;
  v_items      jsonb;
  v_item       jsonb;
  v_key        text;
  v_type       public.client_alias_type;
  v_val        text;
  v_norm       text;
  v_msg        text;
  v_hint       text;
  v_alias_id   uuid;
  v_pid        uuid;
  v_atypes     public.client_alias_type[] := '{}'::public.client_alias_type[];
  v_atexts     text[] := '{}'::text[];
  v_anorms     text[] := '{}'::text[];
  v_akeys      text[] := '{}'::text[];
  v_n_alias_name     int := 0;
  v_n_alias_document int := 0;
  v_n_type           int;
  v_names     text[];
  v_alias_names text[];
  v_cur_names  text[];
  v_new_names  text[];
  v_match_ids  uuid[];
  v_matches    jsonb;
  v_ack        uuid[];
  v_dup_check  boolean;
  v_is_new     boolean := (p_client_id is null);
  v_children   boolean := false;
  v_n          int;
begin
  perform private.require_admin();
  perform private.set_audit_context(p_reason, 'UI', p_correlation_id);

  -- ---- 1. Validação e normalização das entradas (22023) -------------------------------------
  -- Listas de estado final nulas são recusadas: nulas inativariam todos os itens por descuido.
  if p_partner_ids is null then
    raise exception 'A lista de sócios não foi informada.'
      using errcode = 'invalid_parameter_value', hint = 'LIST_REQUIRED',
            detail = pg_catalog.jsonb_build_object('field', 'partner_ids')::text;
  end if;
  if p_aliases is null or p_aliases = 'null'::jsonb then
    raise exception 'A lista de apelidos não foi informada.'
      using errcode = 'invalid_parameter_value', hint = 'LIST_REQUIRED',
            detail = pg_catalog.jsonb_build_object('field', 'aliases')::text;
  end if;

  if v_legal is null or private.normalize_alias(v_legal) = '' then
    raise exception 'Nome do cliente vazio.'
      using errcode = 'invalid_parameter_value', hint = 'NAME_REQUIRED',
            detail = pg_catalog.jsonb_build_object('field', 'legal_name')::text;
  end if;
  if pg_catalog.char_length(v_legal) > 200 then
    raise exception 'Nome do cliente acima de 200 caracteres.'
      using errcode = 'invalid_parameter_value', hint = 'NAME_TOO_LONG',
            detail = pg_catalog.jsonb_build_object('field', 'legal_name')::text;
  end if;
  if v_trade is not null and private.normalize_alias(v_trade) = '' then
    raise exception 'Nome fantasia sem letras ou números.'
      using errcode = 'invalid_parameter_value', hint = 'NAME_REQUIRED',
            detail = pg_catalog.jsonb_build_object('field', 'trade_name')::text;
  end if;
  if pg_catalog.char_length(v_trade) > 200 then
    raise exception 'Nome fantasia acima de 200 caracteres.'
      using errcode = 'invalid_parameter_value', hint = 'NAME_TOO_LONG',
            detail = pg_catalog.jsonb_build_object('field', 'trade_name')::text;
  end if;
  if pg_catalog.char_length(v_notes) > 2000 then
    raise exception 'Observações acima de 2000 caracteres.'
      using errcode = 'invalid_parameter_value', hint = 'NOTES_TOO_LONG';
  end if;

  -- Documento opcional: forma canônica e DV válido (CPF, CNPJ numérico ou alfanumérico).
  if v_document is not null and not private.is_valid_document(v_document) then
    raise exception 'Documento inválido.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_DOCUMENT',
            detail = pg_catalog.jsonb_build_object('field', 'document')::text;
  end if;

  -- Mensalidade: texto decimal com ponto, convertido sem arredondar; > 0; teto do numeric(14,2).
  begin
    v_amount := private.to_money(p_default_monthly_value);
  exception when invalid_parameter_value or numeric_value_out_of_range then
    raise exception 'Mensalidade inválida.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_AMOUNT',
            detail = pg_catalog.jsonb_build_object('field', 'default_monthly_value')::text;
  end;
  if v_amount <= 0 then
    raise exception 'A mensalidade deve ser maior que zero.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_AMOUNT',
            detail = pg_catalog.jsonb_build_object('field', 'default_monthly_value')::text;
  end if;

  if p_due_day is not null and (p_due_day < 1 or p_due_day > 31) then
    raise exception 'Dia de vencimento inválido.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_DUE_DAY',
            detail = pg_catalog.jsonb_build_object('field', 'due_day')::text;
  end if;

  -- Sócios: sem repetição, em ordem de id (a ordem das travas, 9.2).
  if exists (select 1 from pg_catalog.unnest(p_partner_ids) x where x is null) then
    raise exception 'Sócio não encontrado.'
      using errcode = 'P0002', hint = 'NOT_FOUND',
            detail = pg_catalog.jsonb_build_object('field', 'partner_ids')::text;
  end if;
  v_partner_ids := array(select distinct x from pg_catalog.unnest(p_partner_ids) x order by x);

  -- Apelidos: array de {"type","value"}; item desconhecido ou fora do formato -> 22023.
  v_items := p_aliases;
  if pg_catalog.jsonb_typeof(v_items) <> 'array' then
    raise exception 'A lista de apelidos deve ser um array.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_IDENTIFIER',
            detail = pg_catalog.jsonb_build_object('field', 'aliases')::text;
  end if;

  for v_item in
    select e.value from pg_catalog.jsonb_array_elements(v_items) with ordinality as e(value, ord) order by e.ord
  loop
    if pg_catalog.jsonb_typeof(v_item) <> 'object'
       or pg_catalog.jsonb_typeof(v_item -> 'type') is distinct from 'string'
       or (v_item ->> 'type') not in ('NAME', 'DOCUMENT') then
      raise exception 'Apelido desconhecido ou fora do formato.'
        using errcode = 'invalid_parameter_value', hint = 'INVALID_IDENTIFIER',
              detail = pg_catalog.jsonb_build_object('field', 'aliases')::text;
    end if;
    v_type := (v_item ->> 'type')::public.client_alias_type;

    -- Só "type" e "value", e "value" só texto ou nulo.
    for v_key in select k from pg_catalog.jsonb_object_keys(v_item) k loop
      if v_key <> 'type'
         and (v_key <> 'value'
              or pg_catalog.jsonb_typeof(v_item -> v_key) not in ('string', 'null')) then
        raise exception 'Apelido desconhecido ou fora do formato.'
          using errcode = 'invalid_parameter_value', hint = 'INVALID_IDENTIFIER',
                detail = pg_catalog.jsonb_build_object('field', 'aliases')::text;
      end if;
    end loop;

    v_val := nullif(pg_catalog.btrim(v_item ->> 'value', c_ws), '');

    -- Normalização única (3.2, 3.3); o erro ganha o detail com o valor para a tela.
    begin
      v_norm := private.normalize_client_alias(v_type, v_val);
    exception when sqlstate '22023' then
      get stacked diagnostics v_msg = message_text, v_hint = pg_exception_hint;
      raise exception '%', v_msg
        using errcode = 'invalid_parameter_value', hint = v_hint,
              detail = pg_catalog.jsonb_build_object('field', 'aliases', 'value', v_val)::text;
    end;

    if not ((v_type::text || ':' || v_norm) = any (v_akeys)) then
      v_atypes := v_atypes || v_type;
      v_atexts := v_atexts || v_val;
      v_anorms := v_anorms || v_norm;
      v_akeys  := v_akeys  || (v_type::text || ':' || v_norm);
      -- Teto de apelidos ativos por tipo (RAT-D026, 6.6.3): conta só os distintos e para no primeiro acima.
      if v_type = 'NAME' then
        v_n_alias_name := v_n_alias_name + 1;
        v_n_type := v_n_alias_name;
      else
        v_n_alias_document := v_n_alias_document + 1;
        v_n_type := v_n_alias_document;
      end if;
      perform private.assert_list_limit('CLIENT_ALIAS_' || v_type::text, v_n_type);
    end if;
  end loop;

  -- ---- 2. Existência do cliente (leitura sem trava; os ids não são excluídos, I-14) -------------
  if not v_is_new then
    perform 1 from public.clients c where c.id = p_client_id;
    if not found then
      raise exception 'Cliente não encontrado.' using errcode = 'P0002', hint = 'NOT_FOUND';
    end if;
  end if;

  -- ---- 3. Travas: sócios da lista (share, por id) -> cliente (no key update) ------------------
  if pg_catalog.cardinality(v_partner_ids) > 0 then
    perform 1 from public.partners p where p.id = any (v_partner_ids) order by p.id for share;
    select pg_catalog.count(*),
           coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', p.id, 'name', p.name)
                                         order by p.name, p.id) filter (where not p.active), '[]'::jsonb)
      into v_found, v_inactive
      from public.partners p where p.id = any (v_partner_ids);
    if v_found <> pg_catalog.cardinality(v_partner_ids) then
      raise exception 'Sócio não encontrado.'
        using errcode = 'P0002', hint = 'NOT_FOUND',
              detail = pg_catalog.jsonb_build_object('field', 'partner_ids')::text;
    end if;
    if pg_catalog.jsonb_array_length(v_inactive) > 0 then
      raise exception 'Há sócio inativo na lista.'
        using errcode = 'P0001', hint = 'PARTNER_INACTIVE',
              detail = pg_catalog.jsonb_build_object('partners', v_inactive)::text;
    end if;
  end if;

  if not v_is_new then
    select * into v_client from public.clients c where c.id = p_client_id for no key update;
    perform private.assert_version(v_client.updated_at, p_expected_updated_at);
  end if;

  -- ---- 4. Cliente ativo (sempre, no novo) exige ao menos um sócio; inativo pode ficar sem -------
  if (v_is_new or v_client.active) and pg_catalog.cardinality(v_partner_ids) = 0 then
    raise exception 'Cliente ativo precisa de ao menos um sócio indicado.'
      using errcode = 'P0001', hint = 'CLIENT_WITHOUT_PARTNER';
  end if;

  -- ---- 5. Documento novo ou trocado: dono do documento (o trigger repete sob trava) -------------
  if v_document is not null and (v_is_new or v_document is distinct from v_client.document) then
    perform private.assert_client_document_free(v_document, p_client_id, 'document');
  end if;

  -- ---- 6. Aviso de nome repetido (R-C15, 11.4): só no novo ou quando nome, fantasia ou apelidos NAME mudaram.
  --         Também avisa quando um apelido NAME deste cliente é igual ao nome (ou nome fantasia) de OUTRO
  --         cliente (RAT-D024, 26/11/2026): é o inverso do ramo SAME_ALIAS e usa o mesmo rótulo.
  if v_is_new then
    v_dup_check := true;
  else
    v_cur_names := array(select a.normalized_value from public.client_aliases a
                          where a.client_id = v_client.id and a.active and a.alias_type = 'NAME'
                          order by a.normalized_value);
    v_new_names := array(select v_anorms[i] from pg_catalog.generate_subscripts(v_anorms, 1) i
                          where v_atypes[i] = 'NAME' order by v_anorms[i]);
    v_dup_check := private.normalize_alias(v_legal) is distinct from v_client.normalized_name
                or nullif(private.normalize_alias(v_trade), '') is distinct from v_client.normalized_trade_name
                or v_cur_names is distinct from v_new_names;
  end if;

  v_match_ids := '{}'::uuid[];
  if v_dup_check then
    v_names := array(select x from (values (private.normalize_alias(v_legal)),
                                           (nullif(private.normalize_alias(v_trade), ''))) t(x)
                      where x is not null and x <> '');
    v_alias_names := array(select v_anorms[i] from pg_catalog.generate_subscripts(v_anorms, 1) i
                            where v_atypes[i] = 'NAME');
    select coalesce(pg_catalog.array_agg(c.id order by c.normalized_name, c.id), '{}'::uuid[]),
           coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'id', c.id, 'name', c.legal_name, 'document', c.document, 'document_type', c.document_type,
             'active', c.active,
             'match', case when c.normalized_name = any (v_names) or c.normalized_trade_name = any (v_names)
                           then 'SAME_NAME' else 'SAME_ALIAS' end)
             order by c.normalized_name, c.id), '[]'::jsonb)
      into v_match_ids, v_matches
      from public.clients c
     where c.id is distinct from p_client_id
       and (c.normalized_name = any (v_names)
            or c.normalized_trade_name = any (v_names)
            or c.normalized_name = any (v_alias_names)
            or c.normalized_trade_name = any (v_alias_names)
            or exists (select 1 from public.client_aliases a
                        where a.client_id = c.id and a.active and a.alias_type = 'NAME'
                          and a.normalized_value = any (v_names)));

    -- A confirmação vale só para a lista exibida: um parecido novo volta a avisar.
    v_ack := array(select distinct x from pg_catalog.unnest(p_acknowledged_duplicate_ids) x where x is not null);
    if not (v_match_ids <@ v_ack) then
      raise exception 'Há cliente com nome parecido.'
        using errcode = 'P0001', hint = 'POSSIBLE_DUPLICATE',
              detail = pg_catalog.jsonb_build_object('matches', v_matches)::text;
    end if;
  end if;

  -- ---- 7. Escreve o cliente --------------------------------------------------------------------
  if v_is_new then
    insert into public.clients (legal_name, trade_name, document, default_monthly_value, notes, due_day)
    values (v_legal, v_trade, v_document, v_amount, v_notes, p_due_day)
    returning * into v_client;
  else
    -- O campo "active" não é mudado por esta função.
    if v_legal is distinct from v_client.legal_name
       or v_trade is distinct from v_client.trade_name
       or v_document is distinct from v_client.document
       or v_amount is distinct from v_client.default_monthly_value
       or v_notes is distinct from v_client.notes
       or p_due_day is distinct from v_client.due_day then
      update public.clients
         set legal_name = v_legal, trade_name = v_trade, document = v_document,
             default_monthly_value = v_amount, notes = v_notes, due_day = p_due_day
       where id = v_client.id;
    end if;
    v_prev_ids := coalesce(
      array(select cp.partner_id from public.client_partners cp
             where cp.client_id = v_client.id and cp.active order by cp.partner_id), '{}'::uuid[]);
  end if;

  -- ---- 8. Indicações: inativa as ausentes; mantém, reativa a mesma linha ou inclui -------------
  update public.client_partners cp set active = false
   where cp.client_id = v_client.id and cp.active and not (cp.partner_id = any (v_partner_ids));

  foreach v_pid in array v_partner_ids loop
    if exists (select 1 from public.client_partners cp
                where cp.client_id = v_client.id and cp.partner_id = v_pid and cp.active) then
      continue;
    end if;
    update public.client_partners cp set active = true
     where cp.client_id = v_client.id and cp.partner_id = v_pid and not cp.active;
    if not found then
      insert into public.client_partners (client_id, partner_id) values (v_client.id, v_pid);
    end if;
  end loop;

  if v_prev_ids is distinct from v_partner_ids then
    v_children := true;
    perform private.audit_event('client', v_client.id, 'PARTNERS_CHANGE',
      pg_catalog.jsonb_build_object(
        'previous_partner_ids', pg_catalog.to_jsonb(v_prev_ids),
        'new_partner_ids',      pg_catalog.to_jsonb(v_partner_ids),
        'previous_count',       pg_catalog.cardinality(v_prev_ids),
        'new_count',            pg_catalog.cardinality(v_partner_ids)));
  end if;

  -- ---- 9. Apelidos: inativa os ausentes; mantém, reativa (linha inativa mais recente) ou inclui
  update public.client_aliases a set active = false
   where a.client_id = v_client.id and a.active
     and not ((a.alias_type::text || ':' || a.normalized_value) = any (v_akeys));
  get diagnostics v_n = row_count;
  if v_n > 0 then v_children := true; end if;

  for i in 1 .. pg_catalog.cardinality(v_anorms) loop
    if exists (select 1 from public.client_aliases a
                where a.client_id = v_client.id and a.active
                  and a.alias_type = v_atypes[i] and a.normalized_value = v_anorms[i]) then
      continue;
    end if;
    select a.id into v_alias_id
      from public.client_aliases a
     where a.client_id = v_client.id and not a.active
       and a.alias_type = v_atypes[i] and a.normalized_value = v_anorms[i]
     order by a.created_at desc, a.id
     limit 1;
    if found then
      update public.client_aliases set active = true where id = v_alias_id;
    else
      insert into public.client_aliases (client_id, alias_type, alias, normalized_value)
      values (v_client.id, v_atypes[i], v_atexts[i], v_anorms[i]);
    end if;
    v_children := true;
  end loop;

  -- A versão do cliente vale também para indicações e apelidos (6.2): toca o updated_at.
  if v_children and not v_is_new then
    update public.clients set updated_at = pg_catalog.now() where id = v_client.id;
  end if;

  -- Aviso confirmado (só os parecidos que existiam na hora): fica na auditoria.
  if pg_catalog.cardinality(v_match_ids) > 0 then
    perform private.audit_event('client', v_client.id, 'DUPLICATE_WARNING_ACK',
      pg_catalog.jsonb_build_object('matches', pg_catalog.to_jsonb(v_match_ids)));
  end if;

  select * into v_client from public.clients c where c.id = v_client.id;
  return v_client;
end;
$$;

-- -----------------------------------------------------------------------------
-- private.set_client_active (6.4.6): inativar e reativar o cadastro
-- -----------------------------------------------------------------------------

create function public.save_client(
  p_client_id                  uuid,
  p_legal_name                 text,
  p_trade_name                 text,
  p_document                   text,
  p_default_monthly_value      text,
  p_notes                      text,
  p_partner_ids                uuid[],
  p_aliases                    jsonb,
  p_expected_updated_at        timestamptz,
  p_due_day                    smallint,
  p_acknowledged_duplicate_ids uuid[] default null,
  p_reason                     text default null,
  p_correlation_id             uuid default null
) returns public.clients
language sql
security invoker
set search_path = ''
as $$
  select * from private.save_client(p_client_id, p_legal_name, p_trade_name, p_document,
                                    p_default_monthly_value, p_notes, p_partner_ids, p_aliases,
                                    p_expected_updated_at, p_due_day, p_acknowledged_duplicate_ids,
                                    p_reason, p_correlation_id);
$$;


revoke execute on function private.save_client(uuid, text, text, text, text, text, uuid[], jsonb, timestamptz, smallint, uuid[], text, uuid) from public;
grant execute on function private.save_client(uuid, text, text, text, text, text, uuid[], jsonb, timestamptz, smallint, uuid[], text, uuid) to authenticated;
revoke execute on function public.save_client(uuid, text, text, text, text, text, uuid[], jsonb, timestamptz, smallint, uuid[], text, uuid) from public, anon;
grant execute on function public.save_client(uuid, text, text, text, text, text, uuid[], jsonb, timestamptz, smallint, uuid[], text, uuid) to authenticated;

create or replace function private.set_client_active(
  p_client_id           uuid,
  p_active              boolean,
  p_expected_updated_at timestamptz,
  p_reason              text default null,
  p_correlation_id      uuid default null
) returns public.clients
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client public.clients;
begin
  perform private.require_admin();
  perform private.set_audit_context(p_reason, 'UI', p_correlation_id);

  if p_active is null then
    raise exception 'Situação desejada não informada.'
      using errcode = 'invalid_parameter_value', hint = 'ACTIVE_REQUIRED';
  end if;

  select * into v_client from public.clients c where c.id = p_client_id for no key update;
  if not found then
    raise exception 'Cliente não encontrado.' using errcode = 'P0002', hint = 'NOT_FOUND';
  end if;

  -- Idempotência: já está na situação pedida; devolve sem escrever e sem checar a versão.
  if v_client.active = p_active then
    return v_client;
  end if;

  perform private.assert_version(v_client.updated_at, p_expected_updated_at);

  -- Reativar exige ao menos uma indicação ativa (e toda indicação ativa é de sócio ativo, I-02).
  -- O trigger diferido de I-01 repete a checagem no COMMIT. Inativar não tem condição: as
  -- indicações continuam ativas e continuam impedindo a inativação desses sócios (RAT-D025).
  if p_active and not exists (select 1 from public.client_partners cp
                               where cp.client_id = v_client.id and cp.active) then
    raise exception 'Cliente ativo precisa de ao menos um sócio indicado.'
      using errcode = 'P0001', hint = 'CLIENT_WITHOUT_PARTNER';
  end if;

  update public.clients set active = p_active where id = v_client.id;

  select * into v_client from public.clients c where c.id = v_client.id;
  return v_client;
end;
$$;

-- -----------------------------------------------------------------------------
-- Invólucros públicos de escrita (6.1): SECURITY INVOKER, uma linha, mesma assinatura.
-- -----------------------------------------------------------------------------

create or replace function public.set_client_active(
  p_client_id           uuid,
  p_active              boolean,
  p_expected_updated_at timestamptz,
  p_reason              text default null,
  p_correlation_id      uuid default null
) returns public.clients
language sql
security invoker
set search_path = ''
as $$
  select * from private.set_client_active(p_client_id, p_active, p_expected_updated_at, p_reason, p_correlation_id);
$$;

-- -----------------------------------------------------------------------------
-- public.search_clients (6.4.7, 11.5): leitura SECURITY INVOKER; o RLS de quem chama vale.
-- Administrador, Operador e Visualizador leem; Sócio, sem papel e inativo recebem 0 linhas;
-- anon não tem EXECUTE. A mensalidade sai em texto (nunca número JSON, 2.8).
-- p_partner_id (E6a, P-E4-02): só os clientes com indicação ATIVA daquele sócio, no filtro de
-- situação pedido (ativos, inativos ou todos). Combina com o texto; sócio desconhecido -> 0 linhas.
-- -----------------------------------------------------------------------------

drop function public.search_clients(text, text, int, int, uuid);

create function public.search_clients(
  p_query      text default null,
  p_status     text default 'ACTIVE',
  p_limit      int  default 25,
  p_offset     int  default 0,
  p_partner_id uuid default null
) returns table (
  id uuid, legal_name text, trade_name text, document text, document_type text,
  default_monthly_value text, due_day smallint, active boolean, partner_count int, updated_at timestamptz,
  total_count bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_status text := coalesce(p_status, 'ACTIVE');
  v_limit  int  := coalesce(p_limit, 25);
  v_offset int  := coalesce(p_offset, 0);
  v_name   text := private.normalize_alias(p_query);
  v_doc    text := private.normalize_document(p_query);
  v_like   text;
  v_dlike  text;
begin
  if v_status not in ('ACTIVE', 'INACTIVE', 'ALL') then
    raise exception 'Situação do filtro inválida.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_FILTER',
            detail = pg_catalog.jsonb_build_object('field', 'status')::text;
  end if;
  if v_limit < 1 or v_limit > 100 then
    raise exception 'O limite deve ficar entre 1 e 100.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_FILTER',
            detail = pg_catalog.jsonb_build_object('field', 'limit')::text;
  end if;
  if v_offset < 0 then
    raise exception 'O deslocamento não pode ser negativo.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_FILTER',
            detail = pg_catalog.jsonb_build_object('field', 'offset')::text;
  end if;

  -- normalize_alias já tira "%" e "_" (curingas de LIKE); o documento só entra se for [0-9A-Z]{1,14}.
  if v_doc is not null and v_doc !~ '^[0-9A-Z]{1,14}$' then
    v_doc := null;
  end if;
  v_like  := case when v_name <> '' then '%' || v_name || '%' end;
  v_dlike := case when v_doc is not null then v_doc || '%' end;

  return query
    select c.id, c.legal_name, c.trade_name, c.document, c.document_type,
           c.default_monthly_value::text, c.due_day, c.active,
           (select pg_catalog.count(*)::int from public.client_partners cp
             where cp.client_id = c.id and cp.active),
           c.updated_at,
           pg_catalog.count(*) over ()
      from public.clients c
     where (v_status = 'ALL' or (v_status = 'ACTIVE') = c.active)
       and (p_partner_id is null
            or exists (select 1 from public.client_partners cp
                        where cp.client_id = c.id and cp.partner_id = p_partner_id and cp.active))
       and (   (v_like is null and v_dlike is null)
            or c.normalized_name like v_like
            or c.normalized_trade_name like v_like
            or c.document like v_dlike
            or exists (select 1 from public.client_aliases a
                        where a.client_id = c.id and a.active
                          and ((a.alias_type = 'NAME'     and a.normalized_value like v_like)
                            or (a.alias_type = 'DOCUMENT' and a.normalized_value like v_dlike))))
     order by c.normalized_name, c.id
     limit v_limit offset v_offset;
end;
$$;

revoke execute on function public.search_clients(text, text, int, int, uuid) from public, anon;
grant execute on function public.search_clients(text, text, int, int, uuid) to authenticated;
