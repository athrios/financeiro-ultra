"use client";

import { ErrorPanel } from "@/components/shell/error-panel";

export default function ReceiptsError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel error={error} retry={retry} title="Não foi possível carregar os recebimentos." description="Tente novamente em instantes." />;
}
