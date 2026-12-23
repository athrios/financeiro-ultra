"use client";

import { ErrorPanel } from "@/components/shell/error-panel";

export default function ReceiptError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel error={error} retry={retry} title="Não foi possível carregar o recebimento." description="Tente novamente em instantes." />;
}
