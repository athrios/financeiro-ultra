"use client";

import { ErrorPanel } from "@/components/shell/error-panel";

export default function CompetenciesError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel error={error} retry={retry} title="Não foi possível carregar as competências." description="Tente novamente em instantes." />;
}
