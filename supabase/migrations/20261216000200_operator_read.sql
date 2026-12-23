-- =============================================================================
-- Leitura do Operador nas tabelas que o Administrador já lia.
-- Fonte: docs/diagnostico/04-modelagem-dados.md, seção 2.7.
-- A escrita continua em require_admin(). O Visualizador não entra.
-- =============================================================================

drop policy partner_aliases_select_admin on public.partner_aliases;
create policy partner_aliases_select_admin on public.partner_aliases
  for select to authenticated
  using ((select private.can_operate()));

drop policy receivers_select_admin on public.receivers;
create policy receivers_select_admin on public.receivers
  for select to authenticated
  using ((select private.can_operate()));

drop policy receiver_identifiers_select_admin on public.receiver_identifiers;
create policy receiver_identifiers_select_admin on public.receiver_identifiers
  for select to authenticated
  using ((select private.can_operate()));

drop policy audit_logs_select_admin on public.audit_logs;
create policy audit_logs_select_admin on public.audit_logs
  for select to authenticated
  using ((select private.can_operate()));

drop policy client_aliases_select_business on public.client_aliases;
create policy client_aliases_select_business on public.client_aliases
  for select to authenticated
  using (
    (select private.can_operate())
    or (active and (select private.can_read_business()))
  );

-- A lista consolidada seguia is_admin() porque o RLS era de administrador.
-- Com a leitura do Operador, a função passa a usar can_operate(). O Visualizador continua sem linhas.
create or replace function public.search_aliases(
  p_query  text default null,
  p_kind   text default null,
  p_status text default 'ACTIVE',
  p_limit  int  default 50,
  p_offset int  default 0
) returns table (
  kind text, item_id uuid, display_value text, active boolean,
  owner_kind text, owner_id uuid, owner_name text, owner_active boolean,
  partner_id uuid, partner_name text, total_count bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_status text := coalesce(p_status, 'ACTIVE');
  v_limit  int  := coalesce(p_limit, 50);
  v_offset int  := coalesce(p_offset, 0);
  v_name   text := private.normalize_alias(p_query);
  v_doc    text := private.normalize_document(p_query);
  v_raw    text := pg_catalog.lower(pg_catalog.btrim(p_query, E' \t\r\n'));
  v_like   text;   -- nomes
  v_dlike  text;   -- documento (prefixo)
  v_xlike  text;   -- texto bruto em minúsculas, para Pix e conta
  v_alike  text;   -- só alfanumérico em minúsculas, para Pix e conta
begin
  if v_status not in ('ACTIVE', 'INACTIVE', 'ALL') then
    raise exception 'Situação do filtro inválida.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_FILTER',
            detail = pg_catalog.jsonb_build_object('field', 'status')::text;
  end if;
  if p_kind is not null and p_kind not in ('PARTNER_ALIAS', 'CLIENT_ALIAS', 'NAME_VARIANT', 'PIX_KEY', 'BANK_ACCOUNT') then
    raise exception 'Tipo do filtro inválido.'
      using errcode = 'invalid_parameter_value', hint = 'INVALID_FILTER',
            detail = pg_catalog.jsonb_build_object('field', 'kind')::text;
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

  if not private.can_operate() then
    return;
  end if;

  if v_doc is not null and v_doc !~ '^[0-9A-Z]{1,14}$' then
    v_doc := null;
  end if;
  v_like  := case when v_name <> '' then '%' || v_name || '%' end;
  v_dlike := case when v_doc is not null then v_doc || '%' end;
  -- Curingas de LIKE escapados no texto bruto.
  v_xlike := case when v_raw is not null and v_raw <> ''
                  then '%' || pg_catalog.replace(pg_catalog.replace(pg_catalog.replace(v_raw, '\', '\\'), '%', '\%'), '_', '\_') || '%' end;
  v_alike := case when pg_catalog.regexp_replace(v_raw, '[^0-9a-z]', '', 'g') <> ''
                  then '%' || pg_catalog.regexp_replace(v_raw, '[^0-9a-z]', '', 'g') || '%' end;

  return query
    with items as (
      select 'PARTNER_ALIAS'::text as kind, pa.id as item_id, pa.alias as display_value, pa.active as active,
             pa.normalized_value as nv, 'N'::text as match_by,
             'PARTNER'::text as owner_kind, p.id as owner_id, p.name as owner_name, p.active as owner_active,
             p.id as partner_id, p.name as partner_name
        from public.partner_aliases pa
        join public.partners p on p.id = pa.partner_id
       where p_kind is null or p_kind = 'PARTNER_ALIAS'
      union all
      select 'CLIENT_ALIAS', a.id, a.alias, a.active,
             a.normalized_value, case when a.alias_type = 'DOCUMENT' then 'D' else 'N' end,
             'CLIENT', c.id, c.legal_name, c.active,
             null::uuid, null::text
        from public.client_aliases a
        join public.clients c on c.id = a.client_id
       where p_kind is null or p_kind = 'CLIENT_ALIAS'
      union all
      select ri.identifier_type::text,
             ri.id,
             case when ri.identifier_type = 'BANK_ACCOUNT'
                  then ri.bank_name || ' / ' || ri.branch || ' / ' || ri.account_number
                  else ri.value end,
             ri.active,
             ri.normalized_value, case when ri.identifier_type = 'NAME_VARIANT' then 'N' else 'X' end,
             'RECEIVER', r.id, r.holder_name, r.active,
             p.id, p.name
        from public.receiver_identifiers ri
        join public.receivers r on r.id = ri.receiver_id
        join public.partners p on p.id = r.partner_id
       where p_kind is null or p_kind = ri.identifier_type::text
    )
    select i.kind, i.item_id, i.display_value, i.active,
           i.owner_kind, i.owner_id, i.owner_name, i.owner_active,
           i.partner_id, i.partner_name,
           pg_catalog.count(*) over ()
      from items i
     where (v_status = 'ALL' or (v_status = 'ACTIVE') = i.active)
       and (   (v_like is null and v_dlike is null and v_xlike is null)
            or (i.match_by = 'N' and i.nv like v_like)
            or (i.match_by = 'D' and i.nv like v_dlike)
            or (i.match_by = 'X' and (i.nv like v_xlike escape '\'
                                      or pg_catalog.regexp_replace(i.nv, '[^0-9a-z]', '', 'g') like v_alike escape '\')))
     order by pg_catalog.lower(i.display_value), i.kind, i.item_id
     limit v_limit offset v_offset;
end;
$$;

