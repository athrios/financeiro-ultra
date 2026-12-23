-- As conferências adiadas rodam no fim da transação, já fora da função
-- SECURITY DEFINER que gravou o recebimento. Sem SECURITY DEFINER, o papel
-- authenticated não executa private.assert_reversal_set e a confirmação falha.
alter function private.assert_allocation_set() security definer;
alter function private.assert_reversal_from_obligation() security definer;
alter function private.assert_reversal_from_receipt() security definer;
