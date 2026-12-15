import { CircleCheck } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { GuidedEvidence } from "./guided-evidence";
import { GuidedParts } from "./guided-parts";
import type { GuidedConsultationResult } from "./schemas";

const titles = {
  recommended: "Configuração recomendada",
  "over-budget": "Orçamento insuficiente",
  unavailable: "Configuração indisponível",
  error: "Não conseguimos consultar as configurações",
} satisfies Record<GuidedConsultationResult["status"], string>;

function focusHeading(heading: HTMLHeadingElement | null) {
  heading?.focus({ preventScroll: true });
  heading?.closest("section")?.scrollIntoView?.({ block: "start" });
}

export function GuidedResult({
  result,
  profile,
  budgetCents,
  shouldFocus,
  onEdit,
}: {
  result: GuidedConsultationResult;
  profile: string;
  budgetCents: number;
  shouldFocus: boolean;
  onEdit: () => void;
}) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="min-w-0 scroll-mt-28 motion-safe:transition-opacity motion-safe:duration-surface-enter motion-safe:ease-ui lg:col-span-7 motion-safe:starting:opacity-0 [@media(max-height:300px)]:scroll-mt-21"
    >
      <Card className="max-sm:p-gutter-md">
        <CardBody className="grid gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-x-gutter-sm">
            <p className="text-label-md text-on-surface-variant">{profile}</p>
            <Button tone="neutral" onClick={onEdit}>
              Editar respostas
            </Button>
          </div>
          <h2
            ref={shouldFocus ? focusHeading : undefined}
            id={titleId}
            tabIndex={-1}
            className="rounded-control text-headline-md"
          >
            {titles[result.status]}
          </h2>
          {result.status === "recommended" && (
            <>
              <p className="text-title-lg">{result.configuration.name}</p>
              <div className="flex flex-wrap items-center gap-x-gutter-sm gap-y-gutter-xs text-label-md">
                <span className="inline-flex items-center gap-2">
                  <CircleCheck
                    size={18}
                    className="text-success"
                    aria-hidden="true"
                  />
                  Configuração revisada
                </span>
                <span className="text-on-surface-variant">
                  Revisão {result.configuration.revision}
                </span>
              </div>
              <p className="text-body-sm text-on-surface-variant">
                A equipe avaliou essas peças em conjunto para o perfil
                confirmado.
              </p>
            </>
          )}
          {result.status === "over-budget" && (
            <p className="text-on-surface-variant">
              O total das peças da torre mais acessível supera o teto informado.
            </p>
          )}
          {result.status === "unavailable" && (
            <p className="text-on-surface-variant">
              Nenhuma torre completa está disponível para o perfil confirmado.
            </p>
          )}
        </CardBody>
        {result.status === "recommended" && (
          <>
            <GuidedEvidence
              configuration={result.configuration}
              budgetCents={budgetCents}
              profile={profile}
            />
            <GuidedParts
              configuration={result.configuration}
              budgetCents={budgetCents}
            />
          </>
        )}
      </Card>
    </section>
  );
}
