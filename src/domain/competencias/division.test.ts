import { describe, expect, it } from "vitest";

import { parseMoney, toMoneyString } from "@/domain/shared/money";
import { splitEqually } from "@/domain/shared/equal-split";

import { previewEqualShares, receiptsInDivision, reversalObligations, sharesDifferByAtMostOneCent } from "./division";

const ALFA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BETA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const GAMA = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const RECEIPT = "11111111-1111-4111-8111-111111111111";

describe("prévia com splitEqually", () => {
  it("R$ 1.000,00 entre 3 sócios coincide com splitEqually e difere no máximo 1 centavo", () => {
    const shares = previewEqualShares("1000.00", [GAMA, ALFA, BETA], RECEIPT);
    const direct = splitEqually(parseMoney("1000.00"), [GAMA, ALFA, BETA], RECEIPT);
    expect(shares.map((share) => share.amount)).toEqual(
      [GAMA, ALFA, BETA].map((id) => toMoneyString(direct.get(id)!)),
    );
    expect(shares.reduce((sum, share) => sum + parseMoney(share.amount), 0)).toBe(100_000);
    expect(sharesDifferByAtMostOneCent(shares)).toBe(true);
  });

  it("R$ 0,01 entre 3 sócios grava uma parcela zero e não depende da ordem de entrada", () => {
    const forward = previewEqualShares("0.01", [ALFA, BETA, GAMA], RECEIPT);
    const backward = previewEqualShares("0.01", [GAMA, BETA, ALFA], RECEIPT);
    expect(new Map(forward.map((share) => [share.partnerId, share.amount]))).toEqual(
      new Map(backward.map((share) => [share.partnerId, share.amount])),
    );
    expect(forward.filter((share) => share.amount === "0.00").length).toBe(2);
    expect(forward.reduce((sum, share) => sum + parseMoney(share.amount), 0)).toBe(1);
  });

  it("recusa valor zero", () => {
    expect(() => previewEqualShares("0.00", [ALFA], RECEIPT)).toThrow(RangeError);
  });
});

describe("conjunto da divisão e reembolso", () => {
  it("deixa de fora o estornado e quem já tem parcela", () => {
    const rows = [
      { id: "a", state: "CONFIRMED" as const, hasAllocation: false },
      { id: "b", state: "REVERSED" as const, hasAllocation: false },
      { id: "c", state: "CONFIRMED" as const, hasAllocation: true },
    ];
    expect(receiptsInDivision(rows).map((row) => row.id)).toEqual(["a"]);
  });

  it("o dono da conta não deve a própria parcela; parcela zero não vira obrigação", () => {
    const debts = reversalObligations(ALFA, [
      { partnerId: ALFA, amount: "100.00" },
      { partnerId: BETA, amount: "100.00" },
      { partnerId: GAMA, amount: "0.00" },
    ]);
    expect(debts).toEqual([{ partnerId: BETA, amount: "100.00" }]);
  });

  it("se o dono da conta não está na divisão, cada parcela positiva vira obrigação", () => {
    const debts = reversalObligations("dddddddd-dddd-4ddd-8ddd-dddddddddddd", [
      { partnerId: ALFA, amount: "100.00" },
      { partnerId: BETA, amount: "100.00" },
    ]);
    expect(debts).toHaveLength(2);
    expect(debts.reduce((sum, debt) => sum + parseMoney(debt.amount), 0)).toBe(20_000);
  });
});
