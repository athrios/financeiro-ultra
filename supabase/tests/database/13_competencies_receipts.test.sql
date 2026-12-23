-- =============================================================================
-- pgTAP · Competência, recebimento e divisão gravada
-- Nomes fictícios. Não depende de dado real.
-- A suíte local (supabase test db) aplica as migrations e desfaz a transação.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

select plan(52);

insert into auth.users (id, email) values
  ('c1000000-0000-4000-8000-000000000001', 'pgtap-comp-admin@example.com'),
  ('c1000000-0000-4000-8000-000000000002', 'pgtap-comp-operador@example.com'),
  ('c1000000-0000-4000-8000-000000000003', 'pgtap-comp-visualizador@example.com'),
  ('c1000000-0000-4000-8000-000000000004', 'pgtap-comp-socio@example.com');

insert into public.partners (id, name) values
  ('c2000000-0000-4000-8000-000000000001', 'Sócio Alfa'),
  ('c2000000-0000-4000-8000-000000000002', 'Sócio Beta'),
  ('c2000000-0000-4000-8000-000000000003', 'Sócio Gama'),
  ('c2000000-0000-4000-8000-000000000004', 'Sócio Delta');

select private.set_user_access('pgtap-comp-admin@example.com',        'ADMINISTRATOR', null, true, 'fixture de teste', 'pgtap');
select private.set_user_access('pgtap-comp-operador@example.com',     'OPERATOR',      null, true, 'fixture de teste', 'pgtap');
select private.set_user_access('pgtap-comp-visualizador@example.com', 'VIEWER',        null, true, 'fixture de teste', 'pgtap');
select private.set_user_access('pgtap-comp-socio@example.com',        'PARTNER',       'c2000000-0000-4000-8000-000000000001', true, 'fixture de teste', 'pgtap');

insert into public.receivers (id, partner_id, holder_name, active) values
  ('c4000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 'Conta Alfa', true),
  ('c4000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000002', 'Conta Beta', false),
  ('c4000000-0000-4000-8000-000000000004', 'c2000000-0000-4000-8000-000000000004', 'Conta Delta', true);

insert into public.clients (id, legal_name, default_monthly_value, active) values
  ('c6000000-0000-4000-8000-000000000001', 'Cliente Modelo', 1500.00, true),
  ('c6000000-0000-4000-8000-000000000002', 'Cliente Inativo', 800.00, false);

insert into public.client_partners (client_id, partner_id) values
  ('c6000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001'),
  ('c6000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000002'),
  ('c6000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000003'),
  ('c6000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000001');

-- Sócio Delta fica inativo com o recebedor ainda ativo, para a confirmação recusar o sócio.
alter table public.partners disable trigger partners_guard;
update public.partners set active = false where id = 'c2000000-0000-4000-8000-000000000004';
alter table public.partners enable trigger partners_guard;

create function pg_temp.err_of(p_sql text) returns text
language plpgsql as $$
declare v_state text; v_hint text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics v_state = returned_sqlstate, v_hint = pg_exception_hint;
  return v_state || '|' || coalesce(v_hint, '');
end;
$$;

-- -----------------------------------------------------------------------------
-- Mês civil: a sessão deste arquivo fica em UTC. O corte não segue o fuso da sessão.
-- -----------------------------------------------------------------------------
set time zone 'UTC';
select is(
  private.civil_date('2026-01-01 02:30:00+00'::timestamptz),
  date '2025-12-31',
  'Instante que em UTC já é o dia seguinte continua no dia anterior de Brasília');

-- Datas civis calculadas como dono, antes de trocar o papel. authenticated não executa o helper.
select set_config('test.month', date_trunc('month', private.civil_date(clock_timestamp()))::date::text, true);
select set_config('test.horizon_end',
  (date_trunc('month', private.civil_date(clock_timestamp()))::date + interval '24 months')::date::text, true);
select set_config('test.paid_on', private.civil_date(clock_timestamp())::text, true);

-- -----------------------------------------------------------------------------
-- Horizonte, como Administrador
-- -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is(public.ensure_competencies() >= 25, true, 'O horizonte insere os meses do corrente até +24, inclusive');
select is(
  (select count(*) from public.competencies c where c.period_month = current_setting('test.month')::date),
  1::bigint,
  'O mês corrente de Brasília existe');
select is(
  (select count(*) from public.competencies c where c.period_month = current_setting('test.horizon_end')::date),
  1::bigint,
  'O mesmo mês dois anos à frente existe');
select is(
  (select count(*) from public.competencies c where c.period_month < current_setting('test.month')::date),
  0::bigint,
  'A função não cria mês anterior ao corrente');
select is(public.ensure_competencies(), 0, 'Segunda chamada não reinsere mês e não reabre competência');

select set_config('test.comp_id',
  (select id::text from public.competencies where period_month = current_setting('test.month')::date), true);

-- -----------------------------------------------------------------------------
-- Confirmação
-- -----------------------------------------------------------------------------
select lives_ok(
  format($$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001', '10.00', %L::date, null, null)$$,
         current_setting('test.comp_id'), current_setting('test.paid_on')),
  'Recebimento menor que a mensalidade é gravado');
select lives_ok(
  $$set constraints receipts_assert_reversal immediate$$,
  'A conferência adiada do recebimento conclui com o papel authenticated');
set constraints receipts_assert_reversal deferred;
select lives_ok(
  format($$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001', '10.00', %L::date, 'Segundo envio', 'c9000000-0000-4000-8000-000000000001')$$,
         current_setting('test.comp_id'), current_setting('test.paid_on')),
  'Dois recebimentos do mesmo cliente na mesma competência são gravados');
select lives_ok(
  format($$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001', '300.00', %L::date, null, 'c9000000-0000-4000-8000-000000000002')$$,
         current_setting('test.comp_id'), current_setting('test.paid_on')),
  'Terceiro recebimento, de R$ 300,00, para a divisão');

select is(
  (select count(*) from public.receipts where client_id = 'c6000000-0000-4000-8000-000000000001'),
  3::bigint,
  'Não há chave única de cliente por competência');
select is(
  (select count(*) from public.receipt_allocations),
  0::bigint,
  'Confirmar não grava linha de divisão');
select is(pg_temp.err_of(format(
  $$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001', '10.00', date '2000-01-15', null, null)$$,
  current_setting('test.comp_id'))), '22023|PAID_ON_OUTSIDE_MONTH', 'Data fora do mês da competência é recusada');
select is(pg_temp.err_of(format(
  $$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000002', 'c4000000-0000-4000-8000-000000000001', '10.00', %L::date, null, null)$$,
  current_setting('test.comp_id'), current_setting('test.paid_on'))), 'P0001|CLIENT_INACTIVE', 'Cliente inativo é recusado');
select is(pg_temp.err_of(format(
  $$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000002', '10.00', %L::date, null, null)$$,
  current_setting('test.comp_id'), current_setting('test.paid_on'))), 'P0001|RECEIVER_INACTIVE', 'Recebedor inativo é recusado');
select is(pg_temp.err_of(format(
  $$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000004', '10.00', %L::date, null, null)$$,
  current_setting('test.comp_id'), current_setting('test.paid_on'))), 'P0001|PARTNER_INACTIVE', 'Sócio inativo é recusado');

select set_config('test.small_id',
  (select id::text from public.receipts where amount = 10.00 order by created_at, id limit 1), true);
select set_config('test.big_id',
  (select id::text from public.receipts where amount = 300.00), true);

select lives_ok(
  format($$select public.mark_receipt_reversed(%L::uuid, (select updated_at from public.receipts where id = %L::uuid), null, null)$$,
         current_setting('test.small_id'), current_setting('test.small_id')),
  'Marcar estornado antes da divisão');
select is((select state::text from public.receipts where id = current_setting('test.small_id')::uuid), 'REVERSED', 'O recebimento permanece, com a marca');
select is((select count(*) from public.receipts where amount < 0), 0::bigint, 'Não surge valor negativo');
select is((select count(*) from public.reversal_obligations), 0::bigint, 'Estorno antes da divisão não cria obrigação');
select is((select count(*) from public.receipts), 3::bigint, 'Estorno não cria outra linha de recebimento');

-- -----------------------------------------------------------------------------
-- Papéis que não lançam nem gravam a divisão
-- -----------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is(pg_temp.err_of(format(
  $$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001', '10.00', %L::date, null, null)$$,
  current_setting('test.comp_id'), current_setting('test.paid_on'))), '42501|OPERATE_REQUIRED', 'Visualizador não confirma');
select is(pg_temp.err_of(format($$select public.record_division(%L::uuid, null, null)$$, current_setting('test.comp_id'))),
  '42501|ADMIN_REQUIRED', 'Visualizador não grava a divisão');
select cmp_ok((select count(*) from public.competencies), '>', 0::bigint, 'Visualizador lê competências');

-- Mudança 4 (23/12/2026): PARTNER lê competências e recebimentos (igual ao VIEWER).
-- Não lê receivers (can_operate não inclui PARTNER). Não confirma.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
select cmp_ok((select count(*) from public.competencies), '>', 0::bigint, 'Papel Sócio lê competências (igual ao VIEWER, mudança 4)');
select cmp_ok((select count(*) from public.receipts), '>', 0::bigint, 'Papel Sócio lê recebimentos (igual ao VIEWER, mudança 4)');
select is((select count(*) from public.receivers), 0::bigint, 'Papel Sócio não lê recebedores (igual ao VIEWER)');
select throws_ok(
  format($$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001', '10.00', %L::date, null, null)$$,
         current_setting('test.comp_id'), current_setting('test.paid_on')),
  '42501', null, 'Papel Sócio não confirma');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is(pg_temp.err_of(format($$select public.record_division(%L::uuid, null, null)$$, current_setting('test.comp_id'))),
  '42501|ADMIN_REQUIRED', 'Operador não grava a divisão');
select throws_ok(
  $$insert into public.receipt_allocations (receipt_id, partner_id, amount) values ('c4000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000001', 1)$$,
  '42501', null, 'Operador não grava parcela direto na tabela');

-- -----------------------------------------------------------------------------
-- Ato do Administrador
-- -----------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select lives_ok(
  format($$select public.record_division(%L::uuid, 'Fechamento do mês', 'c9000000-0000-4000-8000-000000000003')$$, current_setting('test.comp_id')),
  'Administrador grava a divisão');
select is(
  (select division_recorded_at is not null from public.competencies where id = current_setting('test.comp_id')::uuid),
  true, 'A competência fica com o instante da divisão');
select is(
  (select count(*) from public.receipt_allocations where receipt_id = current_setting('test.small_id')::uuid),
  0::bigint, 'Recebimento estornado antes do ato fica fora da divisão');
select is(
  (select coalesce(sum(amount), 0) = 300.00 from public.receipt_allocations where receipt_id = current_setting('test.big_id')::uuid),
  true, 'A soma das parcelas é o valor do recebimento');
select is(
  (select max(amount) - min(amount) <= 0.01 from public.receipt_allocations where receipt_id = current_setting('test.big_id')::uuid),
  true, 'As parcelas diferem no máximo 1 centavo');
reset role;
select is((
  select count(*) from (
    select a.partner_id::text as partner_key, a.amount
      from public.receipt_allocations a
     where a.receipt_id = current_setting('test.big_id')::uuid
    except
    select s.partner_key, s.amount
      from private.split_equally(
        300.00,
        array['c2000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000002', 'c2000000-0000-4000-8000-000000000003'],
        current_setting('test.big_id')) s
  ) diff
), 0::bigint, 'As parcelas coincidem com split_equally');

-- Troca de sócios depois do ato não altera a parcela. A escrita direta é do dono da tabela:
-- authenticated não tem UPDATE. A função de cadastro continua só do Administrador.
reset role;
update public.client_partners set active = false
 where client_id = 'c6000000-0000-4000-8000-000000000001'
   and partner_id = 'c2000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is(
  (select count(*) from public.receipt_allocations where receipt_id = current_setting('test.big_id')::uuid and partner_id = 'c2000000-0000-4000-8000-000000000003'),
  1::bigint, 'Trocar os sócios do cliente não apaga a parcela gravada');

select is(pg_temp.err_of(format(
  $$select public.confirm_receipt(%L::uuid, 'c6000000-0000-4000-8000-000000000001', 'c4000000-0000-4000-8000-000000000001', '15.00', %L::date, null, null)$$,
  current_setting('test.comp_id'), current_setting('test.paid_on'))), 'P0001|COMPETENCY_CLOSED', 'Depois do ato a competência recusa lançamento novo');
select is(pg_temp.err_of(format($$select public.record_division(%L::uuid, null, null)$$, current_setting('test.comp_id'))),
  'P0001|DIVISION_ALREADY_RECORDED', 'A competência recusa o segundo ato');

select set_config('test.big_version', (select updated_at::text from public.receipts where id = current_setting('test.big_id')::uuid), true);
select set_config('test.alloc_alfa',
  (select amount::text from public.receipt_allocations
    where receipt_id = current_setting('test.big_id')::uuid and partner_id = 'c2000000-0000-4000-8000-000000000001'), true);

select lives_ok(
  format($$select public.mark_receipt_reversed(%L::uuid, %L::timestamptz, null, null)$$,
         current_setting('test.big_id'), current_setting('test.big_version')),
  'Marcar estornado depois da divisão, sem motivo');
select is(
  (select amount::text from public.receipt_allocations
    where receipt_id = current_setting('test.big_id')::uuid and partner_id = 'c2000000-0000-4000-8000-000000000001'),
  current_setting('test.alloc_alfa'), 'A marca não altera a parcela gravada');
select is(
  (select count(*) from public.reversal_obligations where receipt_id = current_setting('test.big_id')::uuid and debtor_partner_id = 'c2000000-0000-4000-8000-000000000001'),
  0::bigint, 'O sócio dono da conta não deve a própria parcela');
select is(
  (select count(*) from public.reversal_obligations where receipt_id = current_setting('test.big_id')::uuid),
  2::bigint, 'Uma obrigação por outro sócio');
select is(
  (select bool_and(creditor_receiver_id = 'c4000000-0000-4000-8000-000000000001' and amount = 100.00)
     from public.reversal_obligations where receipt_id = current_setting('test.big_id')::uuid),
  true, 'Cada obrigação é a parcela já gravada, devida à conta do recebimento');
select is(pg_temp.err_of(format(
  $$select public.mark_receipt_reversed(%L::uuid, (select updated_at from public.receipts where id = %L::uuid), null, null)$$,
  current_setting('test.big_id'), current_setting('test.big_id'))), 'P0001|ALREADY_REVERSED', 'Marcar de novo não cria segunda obrigação');
select is((select count(*) from public.receipts where amount < 0), 0::bigint, 'Não surge lançamento compensatório');

select is(
  (select count(*) from public.audit_logs
    where correlation_id = 'c9000000-0000-4000-8000-000000000002' and entity = 'receipt' and action = 'CREATE' and reason is null),
  1::bigint, 'Confirmar sem motivo conclui e a trilha fica sem motivo');
select is(
  (select reason from public.audit_logs
    where correlation_id = 'c9000000-0000-4000-8000-000000000001' and entity = 'receipt' and action = 'CREATE'),
  'Segundo envio', 'Confirmar com motivo grava o motivo');
select is(
  (select count(*) from public.audit_logs
    where correlation_id = 'c9000000-0000-4000-8000-000000000003' and entity = 'competency' and action = 'RECORD_DIVISION' and reason = 'Fechamento do mês'),
  1::bigint, 'O ato grava auditoria com o motivo');

-- Dia de vencimento: 31 é aceito. Operador não grava.
select lives_ok(
  $$select public.save_client('c6000000-0000-4000-8000-000000000001', 'Cliente Modelo', null, null, '1500.00', null,
      array['c2000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000002']::uuid[],
      '[]'::jsonb,
      (select updated_at from public.clients where id = 'c6000000-0000-4000-8000-000000000001'),
      31::smallint, null, null, null)$$,
  'Administrador grava o dia 31');
select is((select due_day from public.clients where id = 'c6000000-0000-4000-8000-000000000001'), 31::smallint, 'O inteiro 31 permanece gravado');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_client('c6000000-0000-4000-8000-000000000001', 'Cliente Modelo', null, null, '1500.00', null,
      array['c2000000-0000-4000-8000-000000000001']::uuid[], '[]'::jsonb, now(), 10::smallint)$$,
  '42501', null, 'Operador não grava o dia de vencimento');

select * from finish();
rollback;
