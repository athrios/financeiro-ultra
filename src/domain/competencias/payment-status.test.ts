import { describe, expect, it } from "vitest";

import { parseMoney } from "@/domain/shared/money";

import { confirmedReceiptCents, isOverdue, paymentStatus } from "./payment-status";

const monthly = parseMoney("100.00");

describe("status do pagamento no vencimento", () => {
  it("soma zero fica Pendente", () => {
    expect(paymentStatus(parseMoney("0.00"), monthly)).toBe("PENDING");
  });

  it("um centavo abaixo da mensalidade fica Parcial", () => {
    expect(paymentStatus(parseMoney("99.99"), monthly)).toBe("PARTIAL");
  });

  it("valor igual à mensalidade fica Liquidado", () => {
    expect(paymentStatus(parseMoney("100.00"), monthly)).toBe("SETTLED");
  });

  it("valor acima da mensalidade fica Liquidado", () => {
    expect(paymentStatus(parseMoney("100.01"), monthly)).toBe("SETTLED");
  });

  it("isOverdue: Pendente com data anterior a hoje é atrasado", () => {
    expect(isOverdue("PENDING", "2026-12-01", "2026-12-02")).toBe(true);
    expect(isOverdue("PARTIAL", "2026-12-01", "2026-12-23")).toBe(true);
  });

  it("isOverdue: no próprio dia do vencimento não está atrasado", () => {
    expect(isOverdue("PENDING", "2026-12-23", "2026-12-23")).toBe(false);
    expect(isOverdue("PARTIAL", "2026-12-23", "2026-12-23")).toBe(false);
  });

  it("isOverdue: data futura não está atrasada", () => {
    expect(isOverdue("PENDING", "2026-12-30", "2026-12-23")).toBe(false);
  });

  it("isOverdue: Liquidado nunca está atrasado", () => {
    expect(isOverdue("SETTLED", "2026-12-01", "2026-12-23")).toBe(false);
  });

  it("isOverdue: sem data de vencimento não está atrasado", () => {
    expect(isOverdue("PENDING", null, "2026-12-23")).toBe(false);
    expect(isOverdue("PARTIAL", null, "2026-12-23")).toBe(false);
  });

  it("isOverdue: hoje em UTC que já é o dia seguinte ainda é o anterior em Brasília — o chamador fornece o dia correto", () => {
    // O chamador usa civilDateParts(new Date()) que sempre devolve o dia em Brasília.
    // Este teste valida a função pura: se today = "2026-12-01", vencimento = "2026-12-01" → não atrasado.
    expect(isOverdue("PENDING", "2026-12-01", "2026-12-01")).toBe(false);
    expect(isOverdue("PENDING", "2026-12-01", "2026-12-02")).toBe(true);
  });

  it("soma só os confirmados do cliente e deixa o estornado de fora", () => {
    const received = confirmedReceiptCents(
      [
        { clientId: "cliente", state: "CONFIRMED", amount: "40.00" },
        { clientId: "cliente", state: "CONFIRMED", amount: "50.00" },
        { clientId: "cliente", state: "REVERSED", amount: "30.00" },
        { clientId: "outro", state: "CONFIRMED", amount: "100.00" },
      ],
      "cliente",
    );
    expect(received).toBe(parseMoney("90.00"));
    expect(paymentStatus(received, monthly)).toBe("PARTIAL");
  });
});
