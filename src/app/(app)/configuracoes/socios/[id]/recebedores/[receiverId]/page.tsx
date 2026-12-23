import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/form/breadcrumbs";
import { StatusBadge } from "@/components/form/status-badge";
import { guardPage } from "@/components/shell/page-guard";
import { PageHeader } from "@/components/shell/page-header";
import { ContentSkeleton } from "@/components/shell/skeletons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { describeAccount } from "@/domain/cadastros/receiver-identifiers";
import { partnerDetailHref } from "@/domain/cadastros/partner-view";
import { getReceiverDetail, type ReceiverDetail } from "@/server/receivers/receivers";

import { ReceiverActiveControl } from "../_components/receiver-active-control";
import { ReceiverForm } from "../_components/receiver-form";

export const metadata: Metadata = {
  title: "Conta",
};

type Params = Promise<{ id: string; receiverId: string }>;

const HREF = "/configuracoes/socios";

/**
 * Recebedor (UI 7, rota R2): abre direto no formulário, com a situação e a ação de inativar ou
 * reativar no cabeçalho. A versão lida aqui (`updatedAt`, em texto) vai ao formulário para a ação
 * recusar a gravação se outra pessoa salvou antes. Recebedor de outro sócio cai em "não encontrado".
 * Só o Administrador.
 */
export default function ReceiverPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <ReceiverContent params={params} />
    </Suspense>
  );
}

async function ReceiverContent({ params }: { params: Params }) {
  const guard = await guardPage(HREF);
  if (!guard.allowed) return guard.node;

  const { id, receiverId } = await params;
  const receiver = await getReceiverDetail(guard.supabase, receiverId);
  if (!receiver || receiver.partnerId !== id) notFound();

  const partner = { id: receiver.partnerId, name: receiver.partnerName, active: receiver.partnerActive };
  const isAdmin = guard.role === "ADMINISTRATOR";

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Sócios", href: HREF },
          { label: partner.name, href: partnerDetailHref(id) },
          { label: receiver.holderName },
        ]}
      />
      <PageHeader
        title={receiver.holderName}
        meta={<StatusBadge active={receiver.active} />}
        actions={
          isAdmin ? (
            <ReceiverActiveControl
              key={`${receiver.id}:${receiver.updatedAt}:${receiver.active}:${partner.active}`}
              receiver={{ id: receiver.id, holderName: receiver.holderName, active: receiver.active, updatedAt: receiver.updatedAt }}
              partner={partner}
            />
          ) : undefined
        }
      />
      {isAdmin ? (
        <ReceiverForm
          partner={partner}
          initial={{
            id: receiver.id,
            holderName: receiver.holderName,
            active: receiver.active,
            updatedAt: receiver.updatedAt,
            identifiers: receiver.identifiers,
          }}
          cancelHref={partnerDetailHref(id)}
        />
      ) : (
        <ReceiverReadCard receiver={receiver} />
      )}
    </>
  );
}

function ReceiverReadCard({ receiver }: { receiver: ReceiverDetail }) {
  const names = receiver.identifiers.filter((item) => item.type === "NAME_VARIANT");
  const pix = receiver.identifiers.filter((item) => item.type === "PIX_KEY");
  const accounts = receiver.identifiers.filter((item) => item.type === "BANK_ACCOUNT");

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>
          <h2>Dados da conta</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <p>
          Titular: {receiver.holderName}. Situação: {receiver.active ? "Ativo" : "Inativo"}.
        </p>
        <IdentifierBlock title="Variações de nome" empty="Nenhuma variação de nome." count={names.length}>
          {names.map((item) =>
            item.type === "NAME_VARIANT" ? (
              <li key={item.id}>
                {item.value} <StatusBadge active={item.active} />
              </li>
            ) : null,
          )}
        </IdentifierBlock>
        <IdentifierBlock title="Chaves Pix" empty="Nenhuma chave Pix." count={pix.length}>
          {pix.map((item) =>
            item.type === "PIX_KEY" ? (
              <li key={item.id}>
                {item.value} <StatusBadge active={item.active} />
              </li>
            ) : null,
          )}
        </IdentifierBlock>
        <IdentifierBlock title="Contas" empty="Nenhuma conta." count={accounts.length}>
          {accounts.map((item) => (
            <li key={item.id}>
              {describeAccount(item)} <StatusBadge active={item.active} />
            </li>
          ))}
        </IdentifierBlock>
      </CardContent>
    </Card>
  );
}

function IdentifierBlock({
  title,
  empty,
  count,
  children,
}: {
  title: string;
  empty: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <div>
      <h3 className="mb-1 font-medium">{title}</h3>
      {count > 0 ? <ul className="grid gap-1">{children}</ul> : <p className="text-muted-foreground">{empty}</p>}
    </div>
  );
}
