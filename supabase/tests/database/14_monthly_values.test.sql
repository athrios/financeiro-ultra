-- =============================================================================
-- pgTAP · Mensalidade da época
-- Nomes fictícios. A transação desfaz o que este arquivo insere.
-- Não depende de o banco local estar vazio: as leituras filtram pelos ids da fixture.
-- =============================================================================
begin;

create extension if not exists pgtap with schema extensions;

select plan(8);

insert into public.partners (id, name) values
  ('d2000000-0000-4000-8000-000000000099', 'Sócio Época');

-- Cliente que já existia antes do dia 1º de dezembro de 2026.
insert into public.clients (id, legal_name, default_monthly_value, active) values
  ('d6000000-0000-4000-8000-000000000001', 'Cliente Época Antiga', 1000.00, true);

select pg_catalog.set_config('app.recording_monthly_value', 'true', true);
insert into public.client_monthly_values (client_id, monthly_value, valid_from) values
  ('d6000000-0000-4000-8000-000000000001', 1000.00, '2026-11-15 12:00:00-03');
select pg_catalog.set_config('app.recording_monthly_value', '', true);

update public.clients
   set default_monthly_value = 1200.00
 where id = 'd6000000-0000-4000-8000-000000000001';

select is(
  (select monthly_value from public.monthly_values_for_period('2026-12-01')
    where client_id = 'd6000000-0000-4000-8000-000000000001'),
  '1000.00',
  'Mudança depois do dia 1º não altera a mensalidade de dezembro');

select is(
  (select monthly_value from public.monthly_values_for_period('2027-01-01')
    where client_id = 'd6000000-0000-4000-8000-000000000001'),
  '1200.00',
  'O valor novo vale a partir de janeiro');

-- Mudança no próprio dia 1º já vale para aquele mês.
insert into public.clients (id, legal_name, default_monthly_value, active) values
  ('d6000000-0000-4000-8000-000000000002', 'Cliente Época Dia Um', 1000.00, true);

select pg_catalog.set_config('app.recording_monthly_value', 'true', true);
insert into public.client_monthly_values (client_id, monthly_value, valid_from) values
  ('d6000000-0000-4000-8000-000000000002', 1000.00, '2026-11-15 12:00:00-03');
select pg_catalog.set_config('app.recording_monthly_value', '', true);

update public.clients
   set default_monthly_value = 1100.00
 where id = 'd6000000-0000-4000-8000-000000000002';

select pg_catalog.set_config('app.recording_monthly_value', 'true', true);
insert into public.client_monthly_values (client_id, monthly_value, valid_from) values
  ('d6000000-0000-4000-8000-000000000002', 1100.00, '2026-12-01 15:00:00-03');
select pg_catalog.set_config('app.recording_monthly_value', '', true);

select is(
  (select monthly_value from public.monthly_values_for_period('2026-12-01')
    where client_id = 'd6000000-0000-4000-8000-000000000002'),
  '1100.00',
  'Mudança feita no próprio dia 1º já vale para dezembro');

-- Cliente criado depois do dia 1º: o mês de criação acompanha o valor atual.
insert into public.clients (id, legal_name, default_monthly_value, active) values
  ('d6000000-0000-4000-8000-000000000003', 'Cliente Época Novo', 800.00, true);

select is(
  (select monthly_value from public.monthly_values_for_period('2026-12-01')
    where client_id = 'd6000000-0000-4000-8000-000000000003'),
  '800.00',
  'Cliente criado depois do dia 1º usa o valor do cadastro em dezembro');

update public.clients
   set default_monthly_value = 900.00
 where id = 'd6000000-0000-4000-8000-000000000003';

select is(
  (select monthly_value from public.monthly_values_for_period('2026-12-01')
    where client_id = 'd6000000-0000-4000-8000-000000000003'),
  '900.00',
  'Se a mensalidade muda ainda no mês de criação, dezembro acompanha');

select is(
  (select monthly_value from public.monthly_values_for_period('2027-01-01')
    where client_id = 'd6000000-0000-4000-8000-000000000003'),
  '900.00',
  'Janeiro lê o valor vigente, porque o dia 1º de janeiro ainda não congelou outro valor');

select ok(
  (select count(*) from public.client_monthly_values
    where client_id = 'd6000000-0000-4000-8000-000000000003') >= 2,
  'Criar o cliente e mudar a mensalidade gravam histórico');

select throws_ok(
  $$insert into public.client_monthly_values (client_id, monthly_value, valid_from)
    values ('d6000000-0000-4000-8000-000000000003', 900.00, clock_timestamp())$$,
  '42501',
  null,
  'Inserção direta no histórico é recusada');

select * from finish();
rollback;
