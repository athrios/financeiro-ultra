-- =============================================================================
-- Mensalidade do mês de criação: usa o valor vigente mais recente
-- Fonte: docs/diagnostico/10-plano-antes-publicar.md, seção 3, item 15.
-- A migration 20261223000300 já foi aplicada no Postgres local e usava a linha
-- mais antiga quando o cliente ainda não existia no dia 1º. Isso congelava o
-- primeiro valor. O item 15 manda acompanhar a mensalidade atual até o mês acabar.
-- NÃO aplicar no banco hospedado sem autorização do responsável.
-- =============================================================================

create or replace function public.monthly_values_for_period(p_period_month date)
returns table (client_id uuid, monthly_value text)
language sql stable security invoker set search_path = '' as $$
  with
    cutoff_cte as (
      -- Limite exclusivo: início do dia 2 do mês M em Brasília.
      -- Mudança feita no próprio dia 1º entra no mês M (item 16).
      select (
        (p_period_month + interval '1 day')::timestamp
        at time zone 'America/Sao_Paulo'
      )::timestamptz as ts
    ),
    before_cutoff as (
      select distinct on (cmv.client_id)
        cmv.client_id,
        cmv.monthly_value
      from public.client_monthly_values cmv, cutoff_cte
      where cmv.valid_from < cutoff_cte.ts
      order by cmv.client_id, cmv.valid_from desc
    ),
    -- Item 15: cliente sem linha antes do corte ainda não existia no dia 1º.
    -- No mês de criação, o status acompanha a mensalidade vigente mais recente.
    after_only as (
      select distinct on (cmv.client_id)
        cmv.client_id,
        cmv.monthly_value
      from public.client_monthly_values cmv
      where not exists (
        select 1 from before_cutoff bc where bc.client_id = cmv.client_id
      )
      order by cmv.client_id, cmv.valid_from desc
    )
  select client_id, monthly_value::text from before_cutoff
  union all
  select client_id, monthly_value::text from after_only
$$;

comment on function public.monthly_values_for_period(date) is
  'Mensalidade de cada cliente na competência. Vale o valor vigente no fim do dia 1º em America/Sao_Paulo. Cliente criado depois do dia 1º usa a mensalidade vigente mais recente até esse mês acabar.';

revoke execute on function public.monthly_values_for_period(date) from public;
grant  execute on function public.monthly_values_for_period(date) to   authenticated;
