-- =============================================================================
-- Arquivo A — Sócio com leitura do Visualizador + comentário do mês curto
-- Fonte: docs/diagnostico/11-modelagem-antes-publicar.md, seção 6.1 e 3.
-- Resposta do responsável: 23/12/2026, itens 5 e 14.
-- NÃO aplicar no banco hospedado sem autorização do responsável.
-- =============================================================================

-- Redefine can_read_business() para incluir o papel PARTNER.
-- Antes: has_role(ADMINISTRATOR, OPERATOR, VIEWER)         -- PARTNER fora até P-02b
-- Depois: has_role(ADMINISTRATOR, OPERATOR, VIEWER, PARTNER)
--
-- Resposta 14 (23/12/2026): Sócio com cadastro inativo continua lendo — a função
-- não olha partners.active nem chama current_partner_id(). has_role() já exige o
-- perfil ativo (profiles.active = true). Sócio com login inativo: nada.
--
-- Nenhuma política de escrita, nenhum GRANT de escrita, nenhuma tabela mudada.
create or replace function private.can_read_business()
returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(
    'ADMINISTRATOR'::public.app_role,
    'OPERATOR'::public.app_role,
    'VIEWER'::public.app_role,
    'PARTNER'::public.app_role
  );
$$;

-- Reaplicar GRANT/REVOKE explicitamente (mesmo padrão da migration 0300).
revoke execute on function private.can_read_business() from public;
grant  execute on function private.can_read_business() to   authenticated;

-- Atualizar comentário da coluna clients.due_day (mudança 3, 23/12/2026).
-- O inteiro gravado continua 1–31. Só o cálculo usa o ajuste para o último dia.
comment on column public.clients.due_day is
  'Dia de vencimento, 1 a 31, ou nulo quando o Administrador ainda não informou. Quando o dia não existe no mês, a data é o último dia do mês. O valor gravado não muda.';
